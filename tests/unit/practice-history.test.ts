import test from "node:test";
import assert from "node:assert/strict";
import { a, b, setup, call, login, noParams, request } from "./harness";
import type { PracticeHistory, UserId } from "../../shared/types";
setup();
const clock = { now: Date.parse("2026-12-15T18:29:00Z") };
Date.now = () => clock.now;
const samu = await login(a),
  sansu = await login(b);
const { getDb } = await import("../../server/db/index");
const { countSolved } = await import("../../server/practice/solves");
const { GET } = await import("../../app/api/practice/history/route");
const { currentRun, summarize, runLabel } = await import("../../client/practice/historyStats");
const db = getDb();
const at = (iso: string) => Date.parse(iso + "T06:00:00Z");

async function history(cookie = samu, query = "", status = 200) {
  const response = await GET(request("practice/history" + query, "GET", cookie), noParams);
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  return { data: (await response.json()) as PracticeHistory };
}
function handle(user: UserId, platform: string, since: string) {
  db.prepare("INSERT OR REPLACE INTO judge_handles(user_id,platform,handle,updated_at) VALUES(?,?,?,?)").run(
    user,
    platform,
    "secret-handle-" + user,
    at(since),
  );
}
function accept(user: UserId, platform: string, key: string, date: string, url: string | null) {
  db.prepare(
    `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
     VALUES(?,?,?,?,?,?,?,?)`,
  ).run(user, platform, key, "Judge title " + key, url, "1100", at(date), date);
}
function log(cookie: string, solvedOn: string, platform = "other", url = "") {
  const title = "Private title " + solvedOn + platform + url;
  return call(
    "problems",
    "POST",
    cookie,
    {
      title,
      url,
      platform,
      solvedOn,
      difficulty: "easy",
      notes: "private notes",
      topics: ["secret"],
    },
    201,
  );
}
function assertParity(data: PracticeHistory) {
  for (const day of data.days) {
    for (const user of ["samu", "sansu"] as const) {
      const { solved, estimated, logged } = countSolved(user, day.date);
      assert.deepEqual(day.members[user], { solved, estimated, logged }, user + " " + day.date);
    }
  }
}

test("Refuses signed-out callers and query strings", async () => {
  await history("", "", 401);
  await history(samu, "?date=2026-12-01", 400);
});

test("Empty window has 28 oldest-first dates through today", async () => {
  const { data } = await history();
  assert.equal(data.through, "2026-12-15");
  assert.equal(data.days.length, 28);
  assert.equal(data.days[0].date, "2026-11-18");
  assert.equal(data.days[27].date, "2026-12-15");
  assert.ok(summarize(data, "samu").empty);
  assert.equal(summarize(data, "samu").run, null);
});

test("Counts match the daily read on every date, without private fields", async () => {
  handle("samu", "codeforces", "2026-11-20");
  accept("samu", "codeforces", "1A", "2026-11-19", null); // before the handle: never counted
  accept("samu", "codeforces", "1B", "2026-12-10", "https://codeforces.com/problemset/problem/1/B");
  accept("samu", "codeforces", "2C", "2026-12-15", "https://codeforces.com/problemset/problem/2/C");
  handle("samu", "codechef", "2026-11-20");
  accept("samu", "codechef", "delta:1", "2026-12-14", null);
  await log(samu, "2026-12-14", "codechef"); // covered by the estimate
  await log(samu, "2026-12-14", "codechef", "https://www.codechef.com/problems/ABC");
  await log(samu, "2026-12-12", "codeforces", "https://codeforces.com/contest/1/problem/B"); // judge copy
  await log(samu, "2026-12-11", "leetcode", "https://leetcode.com/problems/two-sum/");
  await log(samu, "2026-12-13", "leetcode", "https://leetcode.com/problems/two-sum"); // logged before
  await log(samu, "2026-12-15");
  await log(sansu, "2026-12-14");
  await log(sansu, "2026-12-15");

  const { data } = await history();
  assertParity(data);
  const day = (date: string) => data.days.find((d) => d.date === date)!.members;
  assert.deepEqual(day("2026-11-19").samu, { solved: 0, estimated: 0, logged: 0 });
  assert.deepEqual(day("2026-12-10").samu, { solved: 1, estimated: 0, logged: 0 });
  assert.deepEqual(day("2026-12-11").samu, { solved: 1, estimated: 0, logged: 1 });
  assert.deepEqual(day("2026-12-12").samu, { solved: 0, estimated: 0, logged: 0 });
  assert.deepEqual(day("2026-12-13").samu, { solved: 0, estimated: 0, logged: 0 });
  assert.deepEqual(day("2026-12-14").samu, { solved: 2, estimated: 1, logged: 1 });
  assert.deepEqual(day("2026-12-15").samu, { solved: 2, estimated: 0, logged: 1 });
  for (const d of data.days) {
    assert.deepEqual(Object.keys(d).sort(), ["date", "members"]);
    for (const m of Object.values(d.members)) {
      assert.deepEqual(Object.keys(m).sort(), ["estimated", "logged", "solved"]);
    }
  }
  const text = JSON.stringify(data);
  for (const secret of ["private", "secret", "title", "http", "codeforces", "1100"]) {
    assert.ok(!text.toLowerCase().includes(secret), secret);
  }
  // Both people see the same shared counts.
  assert.deepEqual((await history(sansu)).data, data);

  const summary = summarize(data, "samu");
  assert.equal(summary.mine7, 4);
  assert.equal(summary.joint7, 2);
  assert.deepEqual(summary.run, { days: 2, boundary: false });
  assert.deepEqual(summary.jointRun, { days: 2, boundary: false });
});

test("A handle reset drops earlier judge solves", async () => {
  handle("samu", "codeforces", "2026-12-15");
  const { data } = await history();
  assertParity(data);
  const day = (date: string) => data.days.find((d) => d.date === date)!.members.samu;
  assert.equal(day("2026-12-10").solved, 0);
  assert.equal(day("2026-12-15").solved, 2);
});

test("Midnight moves the window by one date", async () => {
  clock.now += 60000;
  const { data } = await history();
  assert.equal(data.through, "2026-12-16");
  assert.equal(data.days[0].date, "2026-11-19");
  assert.equal(data.days[27].date, "2026-12-16");
  assertParity(data);
  // Today is still open: the run ending yesterday still counts.
  assert.deepEqual(summarize(data, "samu").run, { days: 2, boundary: false });
  assert.equal(summarize(data, "samu").mine7, 4);
});

test("Twenty-eight active days reach the window boundary", async () => {
  const { data: before } = await history(sansu);
  for (const d of before.days) if (d.members.sansu.solved === 0) await log(sansu, d.date);
  const { data } = await history(sansu);
  assertParity(data);
  const run = summarize(data, "sansu").run!;
  assert.deepEqual(run, { days: 28, boundary: true });
  assert.equal(runLabel(run), "28+ days running");
  assert.equal(summarize(data, "sansu").mine7, 7);
});

test("Runs: yesterday grace, gaps and no single-day streaks", () => {
  assert.deepEqual(currentRun([false, true, true, true]), { days: 3, boundary: false });
  assert.deepEqual(currentRun([false, true, true, false]), { days: 2, boundary: false });
  assert.equal(currentRun([true, true, false, false]), null);
  assert.equal(currentRun([true, false, true]), null);
  assert.equal(currentRun([false, false]), null);
  assert.deepEqual(currentRun([true, true, false]), { days: 2, boundary: true });
});
