import test from "node:test";
import assert from "node:assert/strict";
import type { Contest } from "../../../shared/types";
import { call } from "../harness";
import { now, today, future, later, first, second, db, post, patch, get, block, problem } from "./context";

// Practice reviews, contests and the weekly agenda across time zones.
test("Reviews use today across pages", async () => {
  const id = (await post("problems", { ...problem, solvedOn: "2026-11-01" })).data.id;
  for (let i = 0; i < 31; i++) await post("problems", problem);
  const practice = (await get("practice?date=2026-10-01")).data;
  assert.equal(practice.me.today, today);
  assert.equal(practice.due[0].id, id);
  const name = "problems/" + id;
  const review = (stage: number, action = "done", status = 200) =>
    post(name + "/review", { action, stage }, status);
  await call(name + "/review", "POST", second, { action: "done", stage: 0 }, 404);
  assert.equal((await review(0)).data.revisitOn, "2026-12-22");
  await review(0, "done", 409);
  assert.equal((await patch(name, { solvedOn: "2026-11-01" })).data.revisitStage, 1);
  assert.equal((await review(1)).data.revisitOn, "2027-01-05");
  assert.equal((await review(2)).data.revisitOn, null);
  assert.equal((await review(3, "again")).data.revisitOn, later);
  assert.equal((await patch(name, { solvedOn: "2026-11-02" })).data.revisitOn, "2026-11-05");
});
test("Joined overnight contests and weekly agenda", async () => {
  const start = Date.parse("2026-12-17T23:30:00+05:30");
  const insert = db.prepare("INSERT INTO contests VALUES(?,'codechef','event','javascript:bad',?,?,0)");
  insert.run("cc:%42", start, 3600);
  insert.run("zero", start + 1800000, 0);
  insert.run("hidden", start, 3600);
  insert.run("late", now - 1, 3600);
  const plan = (id: string, cookie = first, status = 200) =>
    call("contests/" + id + "/plan", "PUT", cookie, { going: true }, status);
  await plan("late", first, 409);
  await plan("bad id", first, 400);
  await plan("a".repeat(101), first, 400);
  await plan("missing", first, 404);
  assert.equal((await plan("cc:%42")).data.url, "");
  await plan("cc:%42", second);
  await plan("zero");
  await post("blocks", block);
  await post("deadlines", { date: future, title: "Due", note: "", isEstimate: true, who: "both" });
  const goal = (
    await post("goals", {
      title: "Goal",
      targetDate: future,
      trackId: 1,
      description: "",
      status: "active",
    })
  ).data;
  await call("goals/" + goal.id, "DELETE", second, undefined, 404);
  const week = (await get("week?from=2026-12-14")).data;
  assert.equal(week.days.length, 7);
  const thursday = week.days[3];
  assert.equal(thursday.classes[0].start, thursday.blocks[0].start);
  assert.equal(thursday.deadlines[0].isEstimate, true);
  assert.equal(thursday.goals[0].id, goal.id);
  assert.deepEqual(
    thursday.contests.map((c: Contest) => c.id),
    ["cc:%42"],
  );
  assert.equal(thursday.contests[0].going.length, 2);
  assert.deepEqual(
    week.days[4].contests.map((c: Contest) => c.id),
    ["cc:%42", "zero"],
  );
  assert.equal((await get("day?date=2026-12-24")).data.agenda.classes.length, 1);
});
test("Short and long civil days", async () => {
  process.env.DUO_TZ = "America/New_York";
  try {
    for (const [date, id, time, expected] of [
      ["2026-03-08", "spring", "2026-03-09T04:01Z", 0],
      ["2026-11-01", "fall", "2026-11-02T04:59Z", 1],
    ] as const) {
      db.prepare("INSERT INTO contests VALUES(?,'codechef','test','',?,0,0)").run(id, Date.parse(time));
      db.prepare("INSERT INTO contest_plans VALUES('samu',?)").run(id);
      assert.equal((await get("day?date=" + date)).data.agenda.contests.length, expected);
    }
  } finally {
    process.env.DUO_TZ = "Asia/Kolkata";
  }
});
