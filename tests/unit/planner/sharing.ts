import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { autoImplementMethods } from "next/dist/server/route-modules/app-route/helpers/auto-implement-methods.js";
import { call, request } from "../harness";
import { today, future, first, second, post, patch, get, problem, slot } from "./context";

// Shared records, tracks and strict input checks.
test("Shared notes reject stale saves and deletes", async () => {
  for (const resource of ["classes", "notes", "deadlines"]) {
    await call(resource, "GET", "", undefined, 401);
    await call(resource, "POST", "", {}, 401);
    await call(resource + "/1", "PATCH", "", {}, 401);
    await call(resource + "/1", "DELETE", "", undefined, 401);
  }
  const note = (await post("notes", { title: "a", body: "initial", pinned: false })).data;
  const name = "notes/" + note.id;
  const { PATCH, DELETE } = await import("../../../app/api/notes/[id]/route");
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
  const handlers = await import("../../../app/api/tracks/[id]/route");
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
