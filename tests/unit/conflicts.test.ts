import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { a, b, call, login, noParams, request, setup } from "./harness";
setup();
const now = Date.parse("2026-12-15T06:00Z");
Date.now = () => now;
const today = "2026-12-15";
const samu = await login(a);
const sansu = await login(b);
const day = async (date: string, cookie = samu) => (await call("day?date=" + date, "GET", cookie)).data;

test("A tab built for one person is refused once another person is signed in", async () => {
  const { GET } = await import("../../app/api/me/route");
  const { POST } = await import("../../app/api/tasks/route");
  const as = (r: Request, owner: string) => {
    r.headers.set("x-duo-owner", owner);
    return r;
  };
  const ok = await GET(as(request("me", "GET", sansu), "sansu"), noParams);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).id, "sansu");
  const read = await GET(as(request("me", "GET", sansu), "samu"), noParams);
  assert.equal(read.status, 409);
  assert.deepEqual(await read.json(), { error: "switched" });
  const task = {
    date: today,
    title: "draft from samu",
    estMinutes: 25,
    priority: 2,
    trackId: null,
    pinned: false,
  };
  const write = await POST(as(request("tasks", "POST", sansu, task), "samu"), noParams);
  assert.equal(write.status, 409);
  assert.deepEqual(await write.json(), { error: "switched" });
  const tasks = (await day(today, sansu)).members.sansu.tasks;
  assert.equal(
    tasks.some((t: { title: string }) => t.title === task.title),
    false,
  );
  // Without the header, requests behave as before.
  await call("me", "GET", sansu);
});

test("A focus replay with a different body returns the stored record", async () => {
  const input = {
    date: today,
    trackId: null,
    taskId: null,
    minutes: 25,
    note: "deep",
    requestId: randomUUID(),
  };
  const saved = (await call("focus", "POST", samu, input, 201)).data;
  const replay = (await call("focus", "POST", samu, input, 200)).data;
  assert.deepEqual(replay, saved);
  const clash = (await call("focus", "POST", samu, { ...input, minutes: 40, note: "other" }, 409)).data;
  assert.equal(clash.error, "conflict");
  assert.deepEqual(clash.focus, saved);
  assert.equal((await day(today)).focus.filter((f: { note: string }) => f.note === "deep").length, 1);
});

test("Check-in edits change only the fields sent and keep reflections as written", async () => {
  const date = "2026-12-10";
  const wins = "  indented win\n\t- second line  ";
  await call("checkins/" + date, "PUT", samu, {
    energy: 4,
    mood: 2,
    hours: 1.5,
    wins,
    blockers: " b ",
    tomorrow: "",
  });
  assert.equal((await day(date)).checkin.wins, wins);

  const hours = (await call("checkins/" + date, "PATCH", samu, { hours: 3 })).data;
  assert.deepEqual(hours, { energy: 4, mood: 2, hours: 3, wins, blockers: " b ", tomorrow: "" });
  await call("checkins/" + date, "PATCH", samu, { blockers: "  newer elsewhere  " });
  await call("checkins/" + date, "PATCH", samu, { energy: 5 });
  assert.deepEqual((await day(date)).checkin, {
    energy: 5,
    mood: 2,
    hours: 3,
    wins,
    blockers: "  newer elsewhere  ",
    tomorrow: "",
  });

  const fresh = "2026-12-11";
  await call("checkins/" + fresh, "PATCH", samu, { tomorrow: "  plan  " });
  assert.deepEqual((await day(fresh)).checkin, {
    energy: 3,
    mood: 3,
    hours: 0,
    wins: "",
    blockers: "",
    tomorrow: "  plan  ",
  });

  await call("checkins/" + date, "PATCH", samu, {}, 400);
  await call("checkins/" + date, "PATCH", samu, { wins: "x".repeat(2001) }, 400);
  await call("checkins/" + date, "PATCH", samu, { wins: "😀".repeat(2000) });
  await call("checkins/" + date, "PATCH", samu, { mood: 9 }, 400);
  await call("checkins/" + date, "PATCH", samu, { other: 1 }, 400);
  await call("checkins/2026-12-20", "PATCH", samu, { hours: 1 }, 400);
  assert.equal((await day(date, sansu)).checkin, null);
});
