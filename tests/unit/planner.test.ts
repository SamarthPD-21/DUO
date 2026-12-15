import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { autoImplementMethods } from "next/dist/server/route-modules/app-route/helpers/auto-implement-methods.js";
import { a, b, call, request, login, setup } from "./harness";
import type { Task, Contest } from "../../lib/types";
setup();
const now = Date.parse("2026-12-15T06:00Z");
Date.now = () => now;
const today = "2026-12-15",
  future = "2026-12-17",
  later = "2026-12-18";
const first = await login(a),
  second = await login(b),
  device = await login(a);
const { getDb } = await import("../../lib/server/db");
const db = getDb();
const post = (name: string, input: unknown, status = 201) => call(name, "POST", first, input, status);
const patch = (name: string, input: unknown, status = 200) => call(name, "PATCH", first, input, status);
const get = (name: string, cookie = first) => call(name, "GET", cookie);
const task = { date: today, title: "work", estMinutes: 25, priority: 2, trackId: null, pinned: true };
const block = {
  date: future,
  title: "read",
  start: "09:00",
  end: "10:00",
  trackId: null,
  kind: "focus",
};
const problem = {
  platform: "other",
  title: "Practice",
  url: "",
  topics: [],
  notes: "private log",
  difficulty: "unknown",
  solvedOn: today,
};
const slot = {
  title: "Chemistry",
  weekday: 4,
  start: "09:00",
  end: "10:00",
  location: "Lab",
  who: "both",
  note: "",
};
test("Future planning and merged completion", async () => {
  const t = (await post("tasks", { ...task, date: future })).data;
  const c = (await post("blocks", block)).data;
  for (const [name, id] of [
    ["tasks", t.id],
    ["blocks", c.id],
  ]) {
    const route = name + "/" + id;
    await patch(route, { date: later });
    await patch(route, { done: true }, 400);
    await patch(route, { date: today, done: true });
    await patch(route, { date: later }, 400);
    await patch(route, { date: later, done: false });
    await patch(route, {}, 400);
    await call(route, "PATCH", second, { done: false }, 404);
  }
  await patch("blocks/" + c.id, { start: "10:00" }, 400);
  await patch("blocks/" + c.id, { trackId: 5 }, 404);
  await post("blocks", { ...block, end: "08:00" }, 400);
  await post("tasks", { ...task, trackId: 5 }, 404);
});
test("Pin moves, ordering and one daily mark", async () => {
  db.exec("DELETE FROM marks");
  const one = (await post("tasks", task)).data;
  const two = (await post("tasks", task)).data;
  const three = (await post("tasks", task)).data;
  await post("tasks", task, 409);
  const move = (await post("tasks", { ...task, date: future })).data;
  await patch("tasks/" + move.id, { date: today }, 409);
  await patch("tasks/" + three.id, { pinned: false, priority: 3 });
  assert.equal((await patch("tasks/" + move.id, { date: today })).data.task.sort, 2);
  assert.equal(
    (await patch("tasks/" + one.id, { pinned: true, title: "edit" })).data.task.sort,
    one.sort,
  );
  const high = (await post("tasks", { ...task, pinned: false, priority: 1 })).data;
  const tick = (id: number, cookie: string) => call("tasks/" + id, "PATCH", cookie, { done: true });
  const ticks = await Promise.all([tick(one.id, first), tick(two.id, device)]);
  assert.equal(ticks.filter((t) => t.data.drawMark).length, 1);
  Date.now = () => now + 1000;
  const repeat = await tick(one.id, device);
  assert.equal(repeat.data.task.doneAt, now);
  assert.equal(repeat.data.drawMark, false);
  const day = (await get("day?date=" + today)).data;
  assert.deepEqual(
    day.members.samu.tasks.map((t: Task) => t.id),
    [move.id, high.id, three.id, one.id, two.id],
  );
  assert.equal((await patch("tasks/" + one.id, { done: false })).data.task.doneAt, null);
  assert.equal((await tick(one.id, first)).data.drawMark, false);
  await patch("tasks/" + two.id, { done: false });
  Date.now = () => now + 2000;
  await tick(two.id, device);
  const ordered = await get("day?date=" + today);
  assert.deepEqual(
    ordered.data.members.samu.tasks.slice(-2).map((t: Task) => t.id),
    [two.id, one.id],
  );
  assert.equal(db.prepare("SELECT count(*) n FROM marks").get()?.n, 1);
});
test("Focus replay, private check-in and cheers", async () => {
  const input = {
    date: today,
    trackId: 1,
    taskId: null,
    minutes: 25,
    note: "private focus",
    requestId: randomUUID(),
  };
  const save = (cookie: string) => callFocus(cookie);
  async function callFocus(cookie: string) {
    const { POST } = await import("../../app/api/focus/route");
    return POST(request("focus", "POST", cookie, input));
  }
  const pair = await Promise.all([save(first), save(device)]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201]);
  assert.deepEqual(await pair[0].json(), await pair[1].json());
  await post("focus", { ...input, minutes: 26 }, 409);
  await post("focus", { ...input, requestId: "bad" }, 400);
  await post("focus", { ...input, date: future }, 400);
  await post("focus", { ...input, requestId: randomUUID(), trackId: 5 }, 404);
  const check = { energy: 4, mood: 3, hours: 2.5, wins: "private win", blockers: "", tomorrow: "" };
  await call("checkins/" + future, "PUT", first, check, 400);
  await call("checkins/" + today, "PUT", first, check);
  assert.deepEqual((await get("day?date=" + today)).data.checkin, check);
  const partner = (await get("day?date=" + today, second)).data;
  assert.doesNotMatch(JSON.stringify(partner), /private/);
  assert.equal(partner.members.samu.focusMinutes, 25);
  const cheer = (await post("cheers", { message: "Good job" })).data;
  const seen = "cheers/" + cheer.id + "/seen";
  await call(seen, "PUT", first, {}, 404);
  assert.equal((await get("day?date=" + today, second)).data.unread, 1);
  await call(seen, "PUT", second, {});
  assert.equal((await get("day?date=" + today, second)).data.unread, 0);
});
test("Shared notes reject stale saves and deletes", async () => {
  for (const resource of ["classes", "notes", "deadlines"]) {
    await call(resource, "GET", "", undefined, 401);
    await call(resource, "POST", "", {}, 401);
    await call(resource + "/1", "PATCH", "", {}, 401);
    await call(resource + "/1", "DELETE", "", undefined, 401);
  }
  const note = (await post("notes", { title: "a", body: "initial", pinned: false })).data;
  const name = "notes/" + note.id;
  const { PATCH, DELETE } = await import("../../app/api/notes/[id]/route");
  const ctx = { params: Promise.resolve({ id: String(note.id) }) };
  const results = await Promise.all(
    [first, second].map((cookie) =>
      PATCH(request(name, "PATCH", cookie, { version: 1, title: "b" }), ctx),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const current = await results.find((r) => r.ok)!.json();
  assert.deepEqual((await results.find((r) => !r.ok)!.json()).note, current);
  const [save, del] = await Promise.all([
    PATCH(request(name, "PATCH", first, { version: 2, title: "c" }), ctx),
    DELETE(request(name + "?version=1", "DELETE", second), ctx),
  ]);
  assert.equal(del.status, 409);
  assert.equal((await del.json()).note.id, note.id);
  assert.equal(save.status, 200);
  assert.deepEqual(
    (await call(name + "?version=2", "DELETE", second, undefined, 409)).data.note,
    await save.json(),
  );
  await call(name + "?version=3", "DELETE", first);
  await call(name + "?version=3", "DELETE", first, undefined, 404);
});
test("Referenced tracks reject deletion", async () => {
  const route = "tracks/1";
  const handlers = await import("../../app/api/tracks/[id]/route");
  const methods = autoImplementMethods({
    ...handlers,
    PATCH: (req) => handlers.PATCH(req, { params: Promise.resolve({ id: "1" }) }),
  });
  const response = await methods.DELETE(new NextRequest(request(route, "DELETE", first)), {});
  assert.ok(response instanceof Response);
  assert.equal(response.status, 405);
  await patch(route, { name: "renamed" });
  await call(route, "PATCH", second, { name: "foreign" }, 404);
  assert.equal((await get("tracks")).data[0].name, "renamed");
});
test("Strict queries, Unicode and duplicate links", async () => {
  for (const url of [
    "day",
    "practice",
    "week",
    "week?from=" + today,
    "day?date=" + today + "&date=" + today,
    "practice?date=" + today + "&date=" + today,
    "cheers?before=1&before=1",
    "tracks?x=1",
    "day?date=2026-02-29",
  ])
    await call(url, "GET", first, undefined, 400);
  await post("tracks", { name: "🌳".repeat(80) });
  await post("tracks", { name: "🌳".repeat(81) }, 400);
  await post("classes", { ...slot, start: "10:00" }, 400);
  const c = (await post("classes", slot)).data;
  await patch("classes/" + c.id, { end: "08:00" }, 400);
  await post("problems", { ...problem, solvedOn: future }, 400);
  await post("problems", { ...problem, topics: ["a".repeat(100), "b".repeat(100)] }, 400);
  const url = "https://example.org/p";
  const entry = (await post("problems", { ...problem, url, topics: [" Tree "] })).data;
  assert.deepEqual(entry.topics, ["tree"]);
  await post("problems", { ...problem, url }, 409);
  const another = (await post("problems", problem)).data;
  await patch("problems/" + another.id, { url }, 409);
  await patch("problems/" + another.id, { topics: ["A", "a"] }, 400);
  await patch("problems/" + another.id, { topics: ["a,b"] }, 400);
});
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
