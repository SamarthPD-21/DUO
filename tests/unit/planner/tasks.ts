import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Task } from "../../../shared/types";
import { call, noParams, request } from "../harness";
import {
  now,
  today,
  future,
  later,
  first,
  second,
  device,
  db,
  post,
  patch,
  get,
  task,
  block,
} from "./context";

// Tasks, blocks, focus, check-ins and cheers.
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
  assert.equal((await patch("tasks/" + one.id, { pinned: true, title: "edit" })).data.task.sort, one.sort);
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
    const { POST } = await import("../../../app/api/focus/route");
    return POST(request("focus", "POST", cookie, input), noParams);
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
