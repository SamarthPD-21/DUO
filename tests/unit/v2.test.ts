import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { classTimes, time, ValidationError } from "@/lib/server/validate";

const directory = mkdtempSync(join(tmpdir(), "duo-v2-"));
process.env.DUO_DATA_DIR = directory;
const { getDb } = await import("@/lib/server/db");
const { applyMigrations } = await import("@/lib/server/db/migrations");
const { createDayGoal, deleteDayGoal, updateDayGoal } = await import("@/lib/server/repos/dayGoals");
const { createNote, updateNote } = await import("@/lib/server/repos/notes");
const { createClass } = await import("@/lib/server/repos/classes");
const { buildDashboard } = await import("@/lib/server/stats");

test("day goals enforce ownership, track ownership, and the per-day limit", () => {
  const db = getDb();
  const trackId = Number(
    db.prepare("INSERT INTO tracks(user_id,name,emoji,color) VALUES('samu','Owned','x','#123456')")
      .run().lastInsertRowid,
  );
  const goal = createDayGoal("samu", { date: "2026-11-16", title: "Plan", trackId });
  assert.notEqual(goal, null);
  if (goal === null || goal === "limit") assert.fail("Expected a created day goal");
  assert.equal(updateDayGoal("sansu", goal.id, { title: "Partner edit" }), null);
  assert.equal(deleteDayGoal("sansu", goal.id), false);
  assert.equal(createDayGoal("sansu", { date: goal.date, title: "Wrong track", trackId }), null);

  for (let index = 1; index < 8; index++) {
    assert.notEqual(createDayGoal("samu", { date: goal.date, title: `Goal ${index}` }), "limit");
  }
  assert.equal(createDayGoal("samu", { date: goal.date, title: "Ninth goal" }), "limit");
});

test("class time validation rejects malformed and reversed times", () => {
  assert.deepEqual(classTimes("09:00", "10:30"), { start: "09:00", end: "10:30" });
  assert.throws(() => time("9:00", "start"), ValidationError);
  assert.throws(() => time("24:00", "end"), ValidationError);
  assert.throws(() => classTimes("10:30", "09:00"), ValidationError);
  assert.throws(() => createClass("samu", {
    title: "Invalid interval",
    weekday: 1,
    start: "10:30",
    end: "09:00",
    location: "",
    who: "samu",
    note: "",
  }));
});

test("notes detect stale versions and return the current note", () => {
  const note = createNote("samu", "Shared note", "First version", false);
  const saved = updateNote(note.id, "sansu", note.version, { body: "Edited" });
  assert.ok(saved);
  if (!saved) assert.fail("Expected note update");
  assert.equal(saved.conflict, false);
  assert.equal(saved.note.version, 2);
  const conflict = updateNote(note.id, "samu", note.version, { body: "Stale edit" });
  assert.ok(conflict);
  if (!conflict) assert.fail("Expected version conflict");
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.note.body, "Edited");
});

test("a v3 database keeps existing data and adds all v4 tables", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);
  db.prepare("INSERT INTO tasks(user_id,date,title,created_at) VALUES('samu','2026-11-15','Keep',1)").run();
  db.exec(`
    DROP TABLE day_goals;
    DROP TABLE day_plans;
    DROP TABLE classes;
    DROP TABLE notes;
    PRAGMA user_version=3;
  `);
  applyMigrations(db);
  const task = db.prepare("SELECT title FROM tasks WHERE date='2026-11-15'").get() as { title: string };
  assert.equal(task.title, "Keep");
  for (const table of ["day_plans", "day_goals", "classes", "notes"]) {
    const found = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    assert.ok(found, `Expected ${table} table`);
  }
  const version = db.prepare("PRAGMA user_version").get() as { user_version: number };
  assert.equal(Number(version.user_version), 6);
  db.close();
});

test("completed day goals add XP and activate personal streaks", () => {
  const goal = createDayGoal("samu", { date: "2026-11-17", title: "Ship a feature" });
  assert.ok(goal);
  if (!goal || goal === "limit") assert.fail("Expected day goal");
  updateDayGoal("samu", goal.id, { done: true });
  const dashboard = buildDashboard("2026-11-17");
  assert.equal(dashboard.members.samu.xp, 3);
  assert.equal(dashboard.members.samu.streak, 1);
  assert.equal(dashboard.members.samu.today.goalsDone, 1);
  assert.equal(dashboard.members.samu.today.goalsTotal, 1);
});

test("v4 migration is additive when current tables already exist", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA user_version=3");
  db.exec(`CREATE TABLE tracks(id INTEGER PRIMARY KEY, user_id TEXT NOT NULL);`);
  db.exec("INSERT INTO tracks VALUES(1,'samu')");
  applyMigrations(db);
  const track = db.prepare("SELECT user_id FROM tracks WHERE id=1").get() as { user_id: string };
  assert.equal(track.user_id, "samu");
  db.close();
});

test.after(() => rmSync(directory, { recursive: true, force: true }));
