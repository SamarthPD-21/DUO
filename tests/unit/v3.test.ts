import test, { beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";

const directory = mkdtempSync(join(tmpdir(), "duo-v3-"));
process.env.DUO_DATA_DIR = directory;

const [
  { getDb },
  { applyMigrations },
  { fetchOptions },
  leetcode,
  codeforces,
  codechef,
  contests,
  judgeRepos,
  sync,
  contestRepos,
  dsaSolves,
  problemRepos,
  blockRepos,
  classRepos,
  planRepos,
  dsaRepos,
  stats,
  time,
] = await Promise.all([
  import("@/lib/server/db"),
  import("@/lib/server/db/migrations"),
  import("@/lib/server/judges/types"),
  import("@/lib/server/judges/leetcode"),
  import("@/lib/server/judges/codeforces"),
  import("@/lib/server/judges/codechef"),
  import("@/lib/server/judges/contests"),
  import("@/lib/server/repos/judges"),
  import("@/lib/server/judges/sync"),
  import("@/lib/server/repos/contests"),
  import("@/lib/server/dsa-solves"),
  import("@/lib/server/repos/problems"),
  import("@/lib/server/repos/blocks"),
  import("@/lib/server/repos/classes"),
  import("@/lib/server/repos/plan"),
  import("@/lib/server/repos/dsa"),
  import("@/lib/server/stats"),
  import("@/lib/server/time"),
]);

const db = getDb();
const fixtureDir = join(process.cwd(), "tests/unit/fixtures");

function fixtureJson(name: string): unknown {
  return JSON.parse(readFileSync(join(fixtureDir, name), "utf8")) as unknown;
}

function fixtureText(name: string): string {
  return readFileSync(join(fixtureDir, name), "utf8");
}

beforeEach(() => {
  db.exec(`
    DELETE FROM contest_plans;
    DELETE FROM contests;
    DELETE FROM time_blocks;
    DELETE FROM problem_log;
    DELETE FROM judge_solves;
    DELETE FROM judge_stats;
    DELETE FROM judge_handles;
    DELETE FROM judge_attempts;
    DELETE FROM dsa_settings;
    DELETE FROM classes;
    DELETE FROM deadlines;
    DELETE FROM app_meta WHERE key IN ('contests_fetched_at','contests_refresh_backoff_at');
  `);
});

test("v5 fresh and upgraded schema definitions match", () => {
  const fresh = new DatabaseSync(":memory:");
  applyMigrations(fresh);
  const upgraded = new DatabaseSync(":memory:");
  applyMigrations(upgraded);
  upgraded.exec(`
    DROP TABLE time_blocks;
    DROP TABLE contest_plans;
    DROP TABLE contests;
    DROP TABLE problem_log;
    DROP TABLE dsa_settings;
    DROP TABLE judge_solves;
    DROP TABLE judge_stats;
    DROP TABLE judge_attempts;
    DROP TABLE judge_handles;
    PRAGMA user_version=4;
  `);
  applyMigrations(upgraded);

  for (const table of [
    "judge_handles",
    "judge_attempts",
    "judge_stats",
    "judge_solves",
    "problem_log",
  ]) {
    const freshSql = fresh.prepare(
      "SELECT sql FROM sqlite_master WHERE type='table' AND name=?",
    ).get(table) as { sql: string };
    const migratedSql = upgraded.prepare(
      "SELECT sql FROM sqlite_master WHERE type='table' AND name=?",
    ).get(table) as { sql: string };
    assert.equal(migratedSql.sql, freshSql.sql, `${table} DDL matches`);
  }
  const freshIndex = fresh.prepare(
    "SELECT sql FROM sqlite_master WHERE type='index' AND name='problem_log_user_url_solved'",
  ).get() as { sql: string };
  const migratedIndex = upgraded.prepare(
    "SELECT sql FROM sqlite_master WHERE type='index' AND name='problem_log_user_url_solved'",
  ).get() as { sql: string };
  assert.equal(migratedIndex.sql, freshIndex.sql);
  fresh.close();
  upgraded.close();
});

test("judge parsers map recorded public response shapes", () => {
  const lc = leetcode.parseLeetCode(fixtureJson("leetcode-profile.json"));
  assert.equal(lc.solved, 142);
  assert.equal(lc.easy, 60);
  assert.equal(lc.medium, 67);
  assert.equal(lc.hard, 15);
  assert.equal(lc.solves[0]?.key, "two-sum");
  assert.equal(lc.rating, 1684.5);

  const cf = codeforces.parseCodeforces(
    fixtureJson("codeforces-user-info.json"),
    fixtureJson("codeforces-user-rating.json"),
    fixtureJson("codeforces-user-status.json"),
  );
  assert.equal(cf.solved, 1);
  assert.equal(cf.rating, 1850);
  assert.equal(cf.maxRating, 1920);
  assert.equal(cf.rankLabel, "expert");
  assert.equal(cf.solves[0]?.url, "https://codeforces.com/problemset/problem/2034/A");

  const cc = codechef.parseCodeChef(fixtureText("codechef-profile.html"));
  assert.equal(cc.solved, 321);
  assert.equal(cc.rating, 1842);
  assert.equal(cc.maxRating, 1901);
  assert.equal(cc.rankLabel, "4★");
});

test("contest parsers select future contests from each judge payload", () => {
  const cf = contests.parseCodeforcesContests(fixtureJson("codeforces-contests.json"));
  const cc = contests.parseCodeChefContests(fixtureJson("codechef-contests.json"));
  const lc = contests.parseLeetCodeContests(fixtureJson("leetcode-contests.json"));
  assert.equal(cf.length, 1);
  assert.equal(cf[0]?.id, "cf:2034");
  assert.equal(cc[0]?.id, "cc:START200");
  assert.equal(cc[0]?.durationS, 7200);
  assert.equal(lc[0]?.id, "lc:weekly-contest-490");
  assert.equal(lc[0]?.durationS, 5400);
});

test("contest refresh backs off failures, cleans stale rows on success, and caps names", async () => {
  const now = Date.parse("2026-12-15T12:00:00+05:30");
  db.prepare(
    "INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)",
  ).run("cf:stale", "codeforces", "Old CF", "", now + 100_000, 3600, now);
  db.prepare(
    "INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)",
  ).run("cc:stale", "codechef", "Old CC", "", now + 100_000, 3600, now);

  let failCodeforces = true;
  let requests = 0;
  const fetcher: typeof fetch = async (input) => {
    requests++;
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("codeforces.com")) {
      if (failCodeforces) return new Response("{}", { status: 503 });
      return new Response(JSON.stringify({
        status: "OK",
        result: [{
          id: 9001,
          name: "R".repeat(220),
          phase: "BEFORE",
          startTimeSeconds: Math.floor((now + 10_000_000) / 1000),
          durationSeconds: 7200,
        }],
      }));
    }
    if (url.includes("codechef.com")) {
      return new Response(fixtureText("codechef-contests.json"));
    }
    return new Response(JSON.stringify(fixtureJson("leetcode-contests.json")));
  };

  await contestRepos.refreshContestsIfStale(now, fetcher);
  assert.equal(db.prepare(
    "SELECT value FROM app_meta WHERE key='contests_fetched_at'",
  ).get(), undefined);
  assert.equal(db.prepare(
    "SELECT 1 FROM contests WHERE id='cf:stale'",
  ).get() !== undefined, true);
  assert.equal(db.prepare(
    "SELECT 1 FROM contests WHERE id='cc:stale'",
  ).get(), undefined);
  assert.equal(Number(db.prepare(
    "SELECT value FROM app_meta WHERE key='contests_refresh_backoff_at'",
  ).get()?.value), now);

  const attempted = requests;
  await contestRepos.refreshContestsIfStale(now + 60_000, fetcher);
  assert.equal(requests, attempted, "failure backoff suppresses repeated upstream calls");

  failCodeforces = false;
  await contestRepos.refreshContestsIfStale(now + 5 * 60_000, fetcher);
  const saved = db.prepare("SELECT name FROM contests WHERE id='cf:9001'").get() as {
    name: string;
  };
  assert.equal(saved.name.length, 200);
  assert.equal(db.prepare("SELECT 1 FROM contests WHERE id='cf:stale'").get(), undefined);
  assert.equal(Number(db.prepare(
    "SELECT value FROM app_meta WHERE key='contests_fetched_at'",
  ).get()?.value), now + 5 * 60_000);
  assert.equal(db.prepare(
    "SELECT 1 FROM app_meta WHERE key='contests_refresh_backoff_at'",
  ).get(), undefined);
});

test("plan refresh timeout returns control to cached plan data", async () => {
  const date = "2026-11-16";
  db.prepare(
    "INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)",
  ).run("cf:cached", "codeforces", "Cached round", "", Date.parse("2026-11-16T13:00:00+05:30"),
    3600, Date.now());
  await contestRepos.waitForContestRefresh(new Promise<void>(() => {}), 10);
  const result = planRepos.getPlan(date, 1);
  assert.ok(result.days[0]?.items.some((item) => item.title === "Cached round"));
});

test("fetchers constrain hosts, encode handles, send the required user agent, and reject redirects", async () => {
  const requests: { url: string; userAgent: string | null; redirect: RequestRedirect | undefined }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    requests.push({
      url,
      userAgent: new Headers(init?.headers).get("User-Agent"),
      redirect: init?.redirect,
    });
    if (url.includes("codechef.com")) return new Response(fixtureText("codechef-profile.html"));
    return new Response(JSON.stringify(fixtureJson("leetcode-profile.json")), {
      headers: { "Content-Type": "application/json" },
    });
  };
  await Promise.all([
    leetcode.fetchLeetCode("name with spaces", fetcher),
    codechef.fetchCodeChef("name with spaces", fetcher),
  ]);
  assert.ok(requests.some((item) => item.url ===
    "https://leetcode.com/graphql?username=name%20with%20spaces"));
  assert.ok(requests.some((item) => item.url ===
    "https://www.codechef.com/users/name%20with%20spaces"));
  assert.ok(requests.every((item) => item.userAgent === "DUO-planner"));
  assert.ok(requests.every((item) => item.redirect === "error"));
  assert.equal(fetchOptions().redirect, "error");
});

test("external response bodies are streamed with a 2 MB cap", async () => {
  const payload = new Uint8Array(2 * 1024 * 1024 + 1);
  const fetcher: typeof fetch = async () => new Response(payload);
  await assert.rejects(leetcode.fetchLeetCode("large", fetcher), /exceeded 2 MB/);
});

test("Codeforces API calls are sequential and spaced by two seconds", async () => {
  const urls: string[] = [];
  const waits: number[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    urls.push(url);
    if (url.includes("/user.info")) {
      return new Response(JSON.stringify(fixtureJson("codeforces-user-info.json")));
    }
    if (url.includes("/user.rating")) {
      return new Response(JSON.stringify(fixtureJson("codeforces-user-rating.json")));
    }
    return new Response(JSON.stringify(fixtureJson("codeforces-user-status.json")));
  };
  await codeforces.fetchCodeforces("cf_user", fetcher, async (milliseconds) => {
    waits.push(milliseconds);
  });
  assert.deepEqual(urls.map((url) => new URL(url).pathname), [
    "/api/user.info",
    "/api/user.rating",
    "/api/user.status",
  ]);
  assert.deepEqual(waits, [2_000, 2_000]);
});

test(
  "sync honors staleness and force floor, isolates errors, preserves stats, and records deltas",
  async () => {
    const now = Date.now();
    judgeRepos.setJudgeHandles("samu", {
      leetcode: "lc_user",
      codeforces: "cf_user",
      codechef: "cc_user",
    }, now);
    let codechefSolved = 321;
    let failCodeforces = false;
    let requestCount = 0;
    const fetcher: typeof fetch = async (input) => {
      requestCount++;
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("codechef.com/users")) {
        return new Response(
          fixtureText("codechef-profile.html").replace("321", String(codechefSolved)),
        );
      }
      if (url.includes("leetcode.com/graphql")) {
        return new Response(JSON.stringify(fixtureJson("leetcode-profile.json")));
      }
      if (url.includes("/user.info") && failCodeforces) return new Response("{}", { status: 503 });
      if (url.includes("/user.info")) {
        return new Response(JSON.stringify(fixtureJson("codeforces-user-info.json")));
      }
      if (url.includes("/user.rating")) {
        return new Response(JSON.stringify(fixtureJson("codeforces-user-rating.json")));
      }
      if (url.includes("/user.status")) {
        return new Response(JSON.stringify(fixtureJson("codeforces-user-status.json")));
      }
      throw new Error(`Unexpected fetch ${url}`);
    };
    const options = { now, fetcher, wait: async () => {} };
    await sync.syncUser("samu", options);
    assert.equal(requestCount, 5);
    assert.equal(
      judgeRepos.getJudgeStats("samu").find((item) => item.platform === "codechef")?.solved,
      321,
    );
    assert.equal(Number(db.prepare(
      "SELECT COUNT(*) AS n FROM judge_solves WHERE user_id='samu' AND platform='codechef'",
    ).get()?.n), 0);

    await sync.syncUser("samu", { ...options, now: now + 60_000 });
    assert.equal(requestCount, 5, "normal sync does not refresh before 20 minutes");
    const rateLimited = await sync.syncUser("samu", {
      force: true,
      now: now + 59_999,
      fetcher,
      wait: async () => {},
    });
    assert.equal(rateLimited.rateLimited, true);
    assert.equal(requestCount, 5, "force refresh does not run inside the 60 second floor");

    codechefSolved = 323;
    failCodeforces = true;
    await sync.syncUser("samu", { ...options, force: true, now: now + 60_000 });
    const statsRows = judgeRepos.getJudgeStats("samu");
    const codeforcesStats = statsRows.find((item) => item.platform === "codeforces");
    assert.equal(codeforcesStats?.ok, false);
    assert.equal(codeforcesStats?.rating, 1850);
    assert.ok(codeforcesStats?.error);
    assert.equal(statsRows.find((item) => item.platform === "leetcode")?.ok, true);
    assert.equal(Number(db.prepare(
      "SELECT COUNT(*) AS n FROM judge_solves WHERE user_id='samu' AND platform='codechef'",
    ).get()?.n), 2);

    const refreshed = await sync.syncUser("samu", {
      now: now + 20 * 60_000 + 60_001,
      fetcher,
      wait: async () => {},
    });
    assert.equal(refreshed.refreshed.length, 3);
    assert.equal(requestCount, 11);
    dsaRepos.setDsaTarget("samu", 5);
    const dashboard = stats.buildDashboard(time.todayInTz());
    assert.equal(dashboard.members.samu.xp, 10);
    assert.equal(dashboard.members.samu.today.dsaSolved, 2);
    assert.equal(dashboard.members.samu.today.dsaTarget, 5);
    assert.equal(dashboard.members.samu.streak, 1);
  },
);

test("sync shares one in-flight request per user", async () => {
  const now = Date.now();
  judgeRepos.setJudgeHandles("sansu", { codechef: "cc_user" }, now);
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetcher: typeof fetch = async () => {
    await pending;
    return new Response(fixtureText("codechef-profile.html"));
  };
  const first = sync.syncUser("sansu", { now, fetcher });
  const second = sync.syncUser("sansu", { now: now + 1, fetcher });
  assert.strictEqual(first, second);
  release?.();
  await first;
});

test("an initial judge sync does not award XP for solves predating handle setup", async () => {
  const now = Date.now();
  judgeRepos.setJudgeHandles("samu", { codeforces: "cf_user" }, now);
  const fetcher: typeof fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/user.info")) return new Response(JSON.stringify(fixtureJson("codeforces-user-info.json")));
    if (url.includes("/user.rating")) return new Response(JSON.stringify(fixtureJson("codeforces-user-rating.json")));
    return new Response(JSON.stringify(fixtureJson("codeforces-user-status.json")));
  };
  await sync.syncUser("samu", { now, fetcher, wait: async () => {} });
  const member = stats.buildDashboard(time.todayInTz()).members.samu;
  assert.equal(member.xp, 0);
  assert.equal(member.today.dsaSolved, 0);
  assert.equal(member.streak, 0);
});

test("sync attempts survive handle changes, enforce the floor, and discard stale results", async () => {
  const now = Date.parse("2026-12-15T12:00:00+05:30");
  judgeRepos.setJudgeHandles("samu", { codeforces: "old_handle" }, now);
  let release: (() => void) | undefined;
  let requestCount = 0;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetcher: typeof fetch = async (input) => {
    requestCount++;
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/user.info")) {
      await pending;
      return new Response(JSON.stringify(fixtureJson("codeforces-user-info.json")));
    }
    if (url.includes("/user.rating")) {
      return new Response(JSON.stringify(fixtureJson("codeforces-user-rating.json")));
    }
    return new Response(JSON.stringify(fixtureJson("codeforces-user-status.json")));
  };
  const first = sync.syncUser("samu", { now, fetcher, wait: async () => {} });
  judgeRepos.setJudgeHandles("samu", { codeforces: "new_handle" }, now + 1);
  release?.();
  await first;

  assert.equal(Number(db.prepare("SELECT COUNT(*) AS n FROM judge_solves").get()?.n), 0);
  assert.equal(judgeRepos.getJudgeStats("samu").length, 0);
  assert.equal(judgeRepos.getJudgeLastAttempt("samu", "codeforces"), now);
  const requestsAfterOldSync = requestCount;
  const limited = await sync.syncUser("samu", {
    force: true,
    now: now + 59_999,
    fetcher,
    wait: async () => {},
  });
  assert.equal(limited.rateLimited, true);
  assert.equal(requestCount, requestsAfterOldSync);
});

test("CodeChef deltas cap at ten, re-baseline on a drop, and rank labels are capped", () => {
  const snapshot = (solved: number, rankLabel: string | null) => ({
    platform: "codechef" as const,
    solved,
    easy: null,
    medium: null,
    hard: null,
    rating: null,
    maxRating: null,
    rankLabel,
    contests: null,
    solves: [],
  });
  const now = Date.parse("2026-12-15T12:00:00+05:30");
  judgeRepos.saveJudgeSnapshot("samu", "codechef", snapshot(100, null), now);
  judgeRepos.saveJudgeSnapshot("samu", "codechef", snapshot(125, "R".repeat(120)), now + 1);
  assert.equal(Number(db.prepare("SELECT COUNT(*) AS n FROM judge_solves").get()?.n), 10);
  assert.equal(judgeRepos.getJudgeStats("samu")[0]?.rankLabel?.length, 80);

  judgeRepos.saveJudgeSnapshot("samu", "codechef", snapshot(5, null), now + 2);
  assert.equal(Number(db.prepare("SELECT COUNT(*) AS n FROM judge_solves").get()?.n), 10);
  judgeRepos.saveJudgeSnapshot("samu", "codechef", snapshot(7, null), now + 3);
  assert.equal(Number(db.prepare("SELECT COUNT(*) AS n FROM judge_solves").get()?.n), 12);
});

test("manual solves are time-bounded, capped, URL-deduped, and allow empty URLs", () => {
  const now = Date.parse("2026-12-15T12:00:00+05:30");
  for (let index = 0; index < 11; index++) {
    problemRepos.createProblem("samu", {
      title: `Manual ${index}`,
      url: `https://example.com/problem/${index}`,
      platform: "other",
      difficulty: "unknown",
      solvedOn: "2026-12-14",
    }, now);
  }
  problemRepos.createProblem("samu", {
    title: "Too old",
    url: "https://example.com/problem/old",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-13",
  }, now);
  problemRepos.createProblem("samu", {
    title: "Future",
    url: "https://example.com/problem/future",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-16",
  }, now);
  problemRepos.createProblem("samu", {
    title: "No URL 1",
    url: "",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-15",
  }, now);
  problemRepos.createProblem("samu", {
    title: "No URL 2",
    url: "",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-15",
  }, now);

  const counted = dsaSolves.listCountedDsaSolves("2026-12-15");
  assert.equal(counted.length, 12, "manual entries are capped at ten for each solved day");
  const dashboard = stats.buildDashboard("2026-12-15");
  assert.equal(dashboard.members.samu.xp, 60);
  assert.equal(dashboard.members.samu.streak, 2);
});

test("judge and manual solves dedupe by normalized URL and same-day URL uniqueness is partial", () => {
  const now = Date.parse("2026-12-15T12:00:00+05:30");
  judgeRepos.setJudgeHandles("samu", { leetcode: "lc_user" }, now);
  judgeRepos.saveJudgeSnapshot("samu", "leetcode", {
    platform: "leetcode",
    solved: 1,
    easy: 1,
    medium: 0,
    hard: 0,
    rating: null,
    maxRating: null,
    rankLabel: null,
    contests: null,
    solves: [{
      key: "two-sum",
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      difficulty: null,
      solvedAt: now,
    }],
  }, now);
  problemRepos.createProblem("samu", {
    title: "Two Sum manual",
    url: "https://www.leetcode.com/problems/two-sum/?from=manual",
    platform: "leetcode",
    difficulty: "easy",
    solvedOn: "2026-12-15",
  }, now);
  const oneEmptyUrl = {
    title: "No URL",
    url: "",
    platform: "other" as const,
    difficulty: "unknown" as const,
    solvedOn: "2026-12-15",
  };
  problemRepos.createProblem("samu", oneEmptyUrl, now);
  problemRepos.createProblem("samu", { ...oneEmptyUrl, title: "No URL again" }, now);

  const overview = dsaRepos.getDsaOverview("samu", "2026-12-15", now);
  assert.equal(overview.me.solvedToday, 3);
  assert.equal(overview.team.allTimeSolved, 4);
  assert.equal(stats.buildDashboard("2026-12-15").members.samu.xp, 15);

  problemRepos.createProblem("samu", {
    title: "Unique URL",
    url: "https://www.example.com/problem/unique/?source=one",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-15",
  }, now);
  assert.throws(() => problemRepos.createProblem("samu", {
    title: "Same URL",
    url: "https://example.com/problem/unique",
    platform: "other",
    difficulty: "unknown",
    solvedOn: "2026-12-15",
  }, now));
});

test("judge handles must begin with an alphanumeric character", () => {
  assert.throws(
    () => judgeRepos.setJudgeHandles("samu", { leetcode: ".dot" }),
  );
  assert.throws(
    () => judgeRepos.setJudgeHandles("samu", { leetcode: "-dash" }),
  );
  judgeRepos.setJudgeHandles("samu", { leetcode: "a.dot-1" });
  assert.equal(judgeRepos.getJudgeHandle("samu", "leetcode")?.handle, "a.dot-1");
});

test("revision stages advance by 7 and 21 days, finish, and reset from today", () => {
  const solvedOn = "2026-12-15";
  const problem = problemRepos.createProblem("samu", {
    title: "Graph paths",
    url: "https://leetcode.com/problems/graph-paths/",
    platform: "leetcode",
    difficulty: "medium",
    topics: ["Graph", "BFS"],
    solvedOn,
  });
  assert.equal(problem.revisitOn, "2026-12-18");
  const first = problemRepos.updateProblem("samu", problem.id, { revise: "done" }, solvedOn);
  assert.equal(first?.revisitStage, 1);
  assert.equal(first?.revisitOn, "2026-12-22");
  const second = problemRepos.updateProblem("samu", problem.id, { revise: "done" }, solvedOn);
  assert.equal(second?.revisitStage, 2);
  assert.equal(second?.revisitOn, "2027-01-05");
  const third = problemRepos.updateProblem("samu", problem.id, { revise: "done" }, solvedOn);
  assert.equal(third?.revisitStage, 3);
  assert.equal(third?.revisitOn, null);
  const again = problemRepos.updateProblem("samu", problem.id, { revise: "again" }, "2026-12-20");
  assert.equal(again?.revisitStage, 0);
  assert.equal(again?.revisitOn, "2026-12-23");
  assert.deepEqual(problem.topics, ["graph", "bfs"]);
});

test("problem, block, and handle writes are restricted to their owner", () => {
  judgeRepos.setJudgeHandles("samu", { leetcode: "samarth" });
  const problem = problemRepos.createProblem("samu", {
    title: "Owned",
    url: "https://leetcode.com/problems/owned/",
    platform: "leetcode",
    difficulty: "easy",
    solvedOn: "2026-12-15",
  });
  const block = blockRepos.createBlock("samu", {
    date: "2026-12-15",
    start: "09:00",
    end: "10:00",
    title: "Owned block",
    kind: "focus",
  });
  assert.ok(block);
  assert.equal(problemRepos.updateProblem("sansu", problem.id, { title: "Partner edit" }), null);
  assert.equal(problemRepos.deleteProblem("sansu", problem.id), false);
  assert.equal(blockRepos.updateBlock("sansu", block?.id ?? 0, { title: "Partner edit" }), null);
  assert.equal(blockRepos.deleteBlock("sansu", block?.id ?? 0), false);
  judgeRepos.setJudgeHandles("sansu", { leetcode: "partner" });
  assert.equal(judgeRepos.getJudgeHandle("samu", "leetcode")?.handle, "samarth");
});

test("plan merges the matching weekday, contest, deadline, and both users' blocks", () => {
  const date = "2026-11-16";
  classRepos.createClass("samu", {
    title: "Algorithms",
    weekday: 1,
    start: "10:00",
    end: "11:00",
    who: "both",
    location: "Room 1",
    note: "",
  });
  blockRepos.createBlock("samu", {
    date,
    start: "08:00",
    end: "09:00",
    title: "Samu focus",
    kind: "focus",
  });
  blockRepos.createBlock("sansu", {
    date,
    start: "09:00",
    end: "10:00",
    title: "Sansu DSA",
    kind: "dsa",
  });
  db.prepare(
    "INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)",
  ).run("cf:plan", "codeforces", "Round plan", "https://codeforces.com/contests/12",
    Date.parse("2026-11-16T13:00:00+05:30"), 7_200, Date.now());
  db.prepare(
    "INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)",
  ).run("cf:both", "codeforces", "Team round", "https://codeforces.com/contests/13",
    Date.parse("2026-11-16T14:00:00+05:30"), 7_200, Date.now());
  db.prepare("INSERT INTO contest_plans(user_id,contest_id) VALUES('sansu','cf:plan')").run();
  db.prepare("INSERT INTO deadlines(title,date,who,note,is_estimate) VALUES(?,?,?,'',0)")
    .run("Proposal due", date, "both");

  const result = planRepos.getPlan(date, 1);
  const items = result.days[0]?.items ?? [];
  assert.deepEqual(items.map((item) => item.kind), [
    "deadline",
    "block",
    "block",
    "class",
    "contest",
    "contest",
  ]);
  assert.ok(items.some((item) => item.title === "Algorithms" && item.start === "10:00"));
  assert.ok(items.some((item) => item.title === "Round plan" && item.who === "sansu"));
  assert.ok(items.some((item) => item.title === "Team round" && item.who === "both"));
  assert.ok(items.some((item) => item.title === "Samu focus" && item.who === "samu"));
  assert.ok(items.some((item) => item.title === "Sansu DSA" && item.who === "sansu"));
});

after(() => rmSync(directory, { recursive: true, force: true }));
