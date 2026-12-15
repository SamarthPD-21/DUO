import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { a, b, setup, cli, call, login, dir } from "./harness";
import type { Solve, Stats } from "../../lib/types";
setup();
let now = Date.parse("2026-12-14T18:29:00Z");
Date.now = () => now;
const first = await login(a),
  partner = await login(b);
const { getDb } = await import("../../lib/server/db");
const db = getDb();
const fixture = (name: string) => readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
const offline = { NODE_OPTIONS: "--import ./tests/unit/fixtures/offline.mjs" };
const handles = (cookie: string, values: unknown, status = 200) =>
  call("handles", "PUT", cookie, values, status);
const refresh = (force = false, status = 200) => call("sync", "POST", first, { force }, status);
const practice = async (date: string, cookie = first) =>
  (await call("practice?date=" + date, "GET", cookie)).data;
const today = "2026-12-15",
  prior = "2026-12-14";
const log = (title: string, url = "", platform = "other", solvedOn = today) =>
  call(
    "problems",
    "POST",
    first,
    {
      title,
      url,
      platform,
      solvedOn,
      difficulty: "hard",
      notes: "private notes",
      topics: ["private"],
    },
    201,
  );
const requests: string[] = [];
let total = 321;
let bad = false;
const fetcher: typeof fetch = async (input) => {
  const url = String(input);
  requests.push(url);
  if (url.includes("/users/"))
    return new Response(fixture("codechef-profile.html").replace("321", String(total)));
  if (url.includes("username=")) {
    const data = JSON.parse(fixture("leetcode-profile.json"));
    if (bad) data.data.matchedUser.submitStats.acSubmissionNum.pop();
    return Response.json(data);
  }
  if (url.includes("leetcode.com")) return new Response(fixture("leetcode-contests.json"));
  if (url.includes("contest.list")) return new Response(fixture("codeforces-contests.json"));
  if (url.includes("/list/contests")) return new Response(fixture("codechef-contests.json"));
  throw new Error("Unexpected host");
};
globalThis.fetch = fetcher;
test("Automatic sync, hourly feeds and caller cooldown", async () => {
  await handles(first, { codechef: "first", leetcode: "local" });
  await handles(partner, { codechef: "partner" });
  await Promise.all([refresh(), refresh()]);
  assert.equal(requests.length, 6);
  assert.equal(db.prepare("SELECT count(*) n FROM judge_stats").get()?.n, 3);
  assert.equal(db.prepare("SELECT count(*) n FROM judge_solves WHERE platform='codechef'").get()?.n, 0);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM contests ORDER BY id")
      .all()
      .map((r) => r.id),
    ["cc:START200", "cf:2034", "lc:weekly-contest-490"],
  );
  assert.equal(
    db.prepare("SELECT duration_s FROM contests WHERE id='cc:START200'").get()?.duration_s,
    7200,
  );
  await refresh(true, 429);
  assert.equal(requests.length, 6);
  now += 60000;
  total = 323;
  bad = true;
  await refresh(true);
  assert.equal(requests.length, 8);
  assert.ok(!requests.slice(6).some((url) => url.includes("partner")));
  const stats: Stats[] = (await practice(today)).judges;
  const lc = stats.find((s) => s.platform === "leetcode")!;
  assert.equal(lc.solved, 142);
  assert.equal(lc.ok, false);
  assert.equal(lc.lastGoodAt, now - 60000);
  bad = false;
});
test("Baseline drop, recovery and midnight estimates", async () => {
  for (const [value, expected] of [
    [300, 2],
    [322, 2],
    [324, 3],
  ]) {
    now += 60000;
    total = value;
    await refresh(true);
    const day = (await practice(today)).members.samu;
    assert.equal(day.estimated, expected);
    assert.equal(day.solved, expected);
    assert.ok(day.solves.every((s: Solve) => s.source === "estimated"));
  }
  assert.equal((await practice(prior)).members.samu.solved, 0);
  for (let i = 0; i < 4; i++) await log("chef" + i, "", "codechef");
  const result = (await practice(today, partner)).members.samu;
  assert.equal(result.solved, 4);
  assert.equal(result.logged, 1);
  assert.equal(result.solves.at(-1).title, "chef3");
  assert.equal(result.solves.at(-1).difficulty, null);
});
test("Canonical overlap and safe partner projections", async () => {
  await log("first log", "https://www.example.org/a/?x=1", "other", prior);
  await log("later log", "https://example.org/a#b");
  await log("safe link", "https://example.org/b");
  await log("unlinked");
  await log("also unlinked");
  await log("manual duplicate", "https://leetcode.com/problems/new/submissions/", "leetcode", prior);
  await log("unsafe");
  db.exec("UPDATE problem_log SET url='javascript:bad' WHERE title='unsafe'");
  db.prepare(
    `INSERT INTO judge_solves VALUES('samu','leetcode','new','Judge','https://user:pw@example.org',NULL,?,?)`,
  ).run(now, today);
  db.prepare("INSERT INTO contests VALUES('bad','leetcode','Unsafe','data:danger',?,60,0)").run(
    now + 1000,
  );
  const result = await practice(today, partner);
  const day = result.members.samu;
  assert.equal(day.solved, day.solves.length);
  assert.equal(day.solved, 9);
  assert.equal(day.logged, 5);
  assert.equal(day.solves.find((s: Solve) => s.title === "safe link").url, "https://example.org/b");
  assert.equal(day.solves.find((s: Solve) => s.title === "Judge").url, null);
  assert.doesNotMatch(JSON.stringify(result), /javascript:|user:pw|private|later log|data:danger/);
  assert.doesNotMatch(JSON.stringify((await call("problems", "GET", first)).data), /javascript:/);
  assert.equal((await practice(prior)).members.samu.solved, 1);
  assert.equal((await call("day?date=" + today, "GET", first)).data.members.samu.solved, day.solved);
});
test("Handle batch rollback and stale results", async () => {
  const old = db.prepare("SELECT * FROM judge_solves ORDER BY problem_key").all();
  await handles(first, { leetcode: "changed", codechef: "invalid handle" }, 400);
  assert.deepEqual(db.prepare("SELECT * FROM judge_solves ORDER BY problem_key").all(), old);
  now += 60000;
  globalThis.fetch = async (input) => {
    if (String(input).includes("username=")) {
      await handles(first, { leetcode: "updated" });
    } else if (String(input).includes("/users/")) {
      db.exec(
        "UPDATE judge_attempts SET last_attempt_at=last_attempt_at+1 WHERE user_id='samu' AND platform='codechef'",
      );
    }
    return fetcher(input);
  };
  total = 330;
  try {
    await refresh(true);
  } finally {
    globalThis.fetch = fetcher;
  }
  assert.equal(db.prepare("SELECT count(*) n FROM judge_solves WHERE platform='leetcode'").get()?.n, 0);
  assert.equal(
    db.prepare("SELECT high_water FROM judge_stats WHERE user_id='samu'").get()?.high_water,
    324,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM judge_attempts WHERE user_id='samu'").get()?.n, 2);
  await refresh(true, 429);
  assert.equal((await practice(today, partner)).judges[0].solved, 321);
});
test("Spaced requests and earlier acceptance corrections", async () => {
  const { schedule } = await import("../../lib/server/judges/sync");
  await handles(first, { codeforces: "cf1", leetcode: "", codechef: "" });
  await handles(partner, { codeforces: "cf2", codechef: "" });
  const start = now;
  const starts: number[] = [];
  let early = false;
  const mock: typeof fetch = async (input, init) => {
    const url = String(input);
    if (!url.includes("codeforces.com")) return fetcher(input, init);
    starts.push(now);
    if (url.includes("contest.list")) return fetcher(input, init);
    if (url.includes("user.status")) {
      assert.equal(new URL(url).searchParams.get("count"), "200");
      const body = JSON.parse(fixture("codeforces-user-status.json"));
      body.result[0].creationTimeSeconds = start / 1000 + (early ? -1 : 5);
      body.result[1].creationTimeSeconds = start / 1000 + (early ? 2 : 3);
      return Response.json(body);
    }
    return new Response(
      fixture(url.includes("user.info") ? "codeforces-user-info.json" : "codeforces-user-rating.json"),
    );
  };
  const options = {
    fetcher: mock,
    wait: async (ms: number) => {
      now += ms;
    },
  };
  now += 3600000;
  await schedule("samu", options);
  assert.equal(starts.length, 7);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 2000);
  assert.equal(
    db.prepare("SELECT solved_at FROM judge_solves WHERE user_id='samu'").get()?.solved_at,
    start + 3000,
  );
  await log("overlap", "https://codeforces.com/contest/2034/problem/A", "codeforces");
  assert.ok(!(await practice(today)).members.samu.solves.some((s: Solve) => s.title === "overlap"));
  early = true;
  now += 1200000;
  await schedule("samu", options);
  assert.equal(
    db.prepare("SELECT solved_at FROM judge_solves WHERE user_id='samu'").get()?.solved_at,
    start - 1000,
  );
  const solves: Solve[] = (await practice(today)).members.samu.solves;
  assert.ok(!solves.some((s) => s.title === "Array Walk"));
  assert.ok(solves.some((s) => s.title === "overlap"));
});
test("Scheduled feeds and checker exits", async () => {
  db.exec(
    "DELETE FROM judge_handles;DELETE FROM judge_solves;DELETE FROM contests;UPDATE feeds SET attempted_at=0",
  );
  const sync = cli("sync", "", [], dir, offline);
  assert.equal(sync.status, 0, sync.stderr);
  assert.equal(db.prepare("SELECT count(*) n FROM contests").get()?.n, 3);
  db.exec(`INSERT INTO judge_handles VALUES ('samu','codechef','chef',1),('sansu','codechef','other',1);
 INSERT INTO judge_solves VALUES('samu','codechef','named','named',NULL,NULL,1,'2021-01-01'),
 ('samu','codechef','delta:1:1','anonymous',NULL,NULL,1,'2021-01-01')`);
  const check = (...args: string[]) => cli("check-dsa", "", args, dir, offline);
  const both = check("2021-01-01", "--json");
  assert.equal(both.status, 1, both.stderr);
  const report = JSON.parse(both.stdout);
  assert.equal(report.people.length, 2);
  assert.equal(report.people[0].codechef.solves, 1);
  assert.equal(report.people[1].submitted, false);
  assert.equal(check("samu", "2021-01-01").status, 0);
  assert.match(check("2021-01-01").stdout, /Public windows/);
  assert.equal(check("2026-02-30").status, 2);
  db.exec("INSERT INTO judge_handles VALUES('sansu','codeforces','cf',1),('sansu','leetcode','lc',1)");
  const active = check("2021-01-01", "--json");
  assert.equal(active.status, 0, active.stderr);
  const person = JSON.parse(active.stdout).people[1];
  assert.equal(person.codeforces.submissions, 3);
  assert.equal(person.codeforces.accepted, 1);
  assert.equal(person.leetcode.submissions, 4);
  assert.equal(person.leetcode.accepted, 1);
});
test("Remote size limit and long contests", async () => {
  db.exec("UPDATE feeds SET attempted_at=0;DELETE FROM judge_handles");
  let size = 3 * 1024 * 1024;
  globalThis.fetch = async (input, init) => {
    if (String(input).includes("/list/contests"))
      return new Response(
        " ".repeat(size) +
          JSON.stringify({
            future_contests: [
              {
                contest_code: "LONG",
                contest_name: "Long",
                contest_start_date: "2026-12-20T10:00:00",
                contest_duration: 10080,
              },
            ],
          }),
      );
    return fetcher(input, init);
  };
  const { schedule } = await import("../../lib/server/judges/sync");
  const options = {
    wait: async (ms: number) => {
      now += ms;
    },
  };
  await schedule("samu", options);
  const event = db.prepare("SELECT * FROM contests WHERE id='cc:LONG'").get();
  assert.equal(event?.duration_s, 604800);
  assert.equal(event?.starts_at, Date.parse("2026-12-20T04:30Z"));
  size = 4 * 1024 * 1024;
  now += 3600000;
  await schedule("samu", options);
  assert.ok(db.prepare("SELECT error FROM feeds WHERE platform='codechef'").get()?.error);
  assert.deepEqual(db.prepare("SELECT * FROM contests WHERE id='cc:LONG'").get(), event);
  globalThis.fetch = fetcher;
});
