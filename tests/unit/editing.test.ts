import test from "node:test";
import assert from "node:assert/strict";
import { a, b, call, login, setup } from "./harness";
setup();
const now = Date.parse("2026-12-15T06:00Z");
Date.now = () => now;
globalThis.fetch = async () => {
  throw new Error("Saving settings must not reach the network");
};
const today = "2026-12-15",
  future = "2026-12-17";
const first = await login(a),
  device = await login(a),
  partner = await login(b);
const { getDb } = await import("../../lib/server/db");
const db = getDb();
const handles = (values: unknown, status = 200, cookie = first) =>
  call("handles", "PUT", cookie, values, status);
const target = () => db.prepare("SELECT target FROM people WHERE id='samu'").get()?.target;
const stored = () =>
  db
    .prepare("SELECT platform,handle FROM judge_handles WHERE user_id='samu' ORDER BY platform")
    .all()
    .map((r) => ({ ...r }));

test("Handles and target save together or not at all", async () => {
  assert.equal(target(), 3);
  await handles({ target: 7, leetcode: "bad handle" }, 400);
  await handles({ target: 7, codechef: 5 }, 400);
  await handles({ target: 0, leetcode: "fine" }, 400);
  assert.equal(target(), 3);
  assert.deepEqual(stored(), []);
  await handles({}, 400);

  const saved = (await handles({ target: 7, leetcode: "sam" })).data;
  assert.equal(target(), 7);
  assert.deepEqual(
    saved.map((s: { platform: string; handle: string }) => [s.platform, s.handle]),
    [["leetcode", "sam"]],
  );

  // A second device connects CodeChef; a stale form that only changed the target must not touch it.
  await handles({ codechef: "chef" }, 200, device);
  db.exec(
    "INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date) " +
      "VALUES('samu','codechef','k','t',NULL,NULL,1,'2026-12-15')",
  );
  await handles({ target: 4 });
  assert.equal(target(), 4);
  assert.deepEqual(stored(), [
    { platform: "codechef", handle: "chef" },
    { platform: "leetcode", handle: "sam" },
  ]);
  assert.equal(db.prepare("SELECT count(*) n FROM judge_solves WHERE user_id='samu'").get()?.n, 1);

  // Resending an unchanged handle keeps its synced history.
  await handles({ codechef: "chef" });
  assert.equal(db.prepare("SELECT count(*) n FROM judge_solves WHERE user_id='samu'").get()?.n, 1);
  // Target alone still works through the dedicated route.
  await call("target", "PUT", first, { target: 5 });
  assert.equal(target(), 5);
  await handles({ leetcode: "" });
  assert.deepEqual(stored(), [{ platform: "codechef", handle: "chef" }]);
});

test("Note bodies keep their whitespace while titles are trimmed", async () => {
  const body = "  indented line\n\tsecond line  \n\n";
  const note = (await call("notes", "POST", first, { title: "  Plan  ", body, pinned: false }, 201))
    .data;
  assert.equal(note.title, "Plan");
  assert.equal(note.body, body);
  const next = "\n    code block\n  ";
  const updated = (
    await call("notes/" + note.id, "PATCH", partner, { version: note.version, body: next })
  ).data;
  assert.equal(updated.body, next);
  assert.equal(updated.title, "Plan");
  const listed = (await call("notes", "GET", first)).data;
  assert.equal(listed.find((n: { id: number }) => n.id === note.id).body, next);
  await call("notes", "POST", first, { title: "x", body: "bad\u0007", pinned: false }, 400);
});

test("A full pinned day names the pin limit", async () => {
  const task = { date: today, title: "pin", estMinutes: 25, priority: 2, trackId: null, pinned: true };
  for (let i = 0; i < 3; i++) await call("tasks", "POST", first, task, 201);
  const extra = await call("tasks", "POST", first, task, 409);
  assert.deepEqual(extra.data, { error: "conflict", field: "pinned" });
  const later = (await call("tasks", "POST", first, { ...task, date: future }, 201)).data;
  const moved = await call("tasks/" + later.id, "PATCH", first, { date: today }, 409);
  assert.deepEqual(moved.data, { error: "conflict", field: "pinned" });
});

test("Problem edits leave an untouched stored link alone", async () => {
  const problem = (
    await call(
      "problems",
      "POST",
      first,
      {
        title: "Imported",
        url: "",
        platform: "other",
        difficulty: "unknown",
        topics: [],
        notes: "",
        solvedOn: today,
      },
      201,
    )
  ).data;
  // Simulate an imported link that the app cannot render safely.
  db.prepare("UPDATE problem_log SET url=? WHERE id=?").run("ftp://old.example/p", problem.id);
  const edited = (await call("problems/" + problem.id, "PATCH", first, { notes: "revisit" })).data;
  assert.equal(edited.url, "");
  assert.equal(edited.notes, "revisit");
  assert.equal(
    db.prepare("SELECT url FROM problem_log WHERE id=?").get(problem.id)?.url,
    "ftp://old.example/p",
  );
});

test("Edits from two devices only change the fields each one sent", async () => {
  const block = (
    await call(
      "blocks",
      "POST",
      first,
      { date: future, title: "read", start: "09:00", end: "10:00", trackId: null, kind: "focus" },
      201,
    )
  ).data;
  await call("blocks/" + block.id, "PATCH", first, { title: "read more" });
  const b2 = (await call("blocks/" + block.id, "PATCH", device, { end: "11:00" })).data;
  assert.equal(b2.title, "read more");
  assert.equal(b2.end, "11:00");

  const slot = (
    await call(
      "classes",
      "POST",
      first,
      { title: "Chem", weekday: 2, start: "09:00", end: "10:00", location: "Lab", who: "both", note: "" },
      201,
    )
  ).data;
  await call("classes/" + slot.id, "PATCH", first, { location: "Hall" });
  const s2 = (await call("classes/" + slot.id, "PATCH", partner, { note: "bring goggles" })).data;
  assert.deepEqual([s2.location, s2.note, s2.title], ["Hall", "bring goggles", "Chem"]);

  const deadline = (
    await call(
      "deadlines",
      "POST",
      first,
      { title: "Essay", date: future, who: "both", note: "", isEstimate: false },
      201,
    )
  ).data;
  await call("deadlines/" + deadline.id, "PATCH", partner, { isEstimate: true });
  const d2 = (await call("deadlines/" + deadline.id, "PATCH", first, { title: "Essay draft" })).data;
  assert.deepEqual([d2.title, d2.isEstimate, d2.date], ["Essay draft", true, future]);

  const goal = (
    await call(
      "goals",
      "POST",
      first,
      { title: "Graphs", description: "", trackId: null, targetDate: null, status: "active" },
      201,
    )
  ).data;
  await call("goals/" + goal.id, "PATCH", first, { description: "BFS then DFS" });
  const g2 = (await call("goals/" + goal.id, "PATCH", device, { targetDate: future })).data;
  assert.deepEqual([g2.description, g2.targetDate, g2.title], ["BFS then DFS", future, "Graphs"]);
});
