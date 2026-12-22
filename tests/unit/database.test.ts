import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { a, call, login, noParams, path, request, setup, temp } from "./harness";
import type { Migration } from "../../server/db/migrations";
setup();
const { migrate, versionOf } = await import("../../server/db/migrations");
const { insert } = await import("../../server/db/index");
const { toAppError } = await import("../../server/errors");

function copy() {
  const folder = temp();
  const file = join(folder, "planner.db");
  copyFileSync(path, file);
  return { db: new DatabaseSync(file), file, backups: () => readdirSync(join(folder, "backups")) };
}
const addColour: Migration = { version: 8, up: (db) => db.exec("ALTER TABLE notes ADD COLUMN colour TEXT") };
const columns = (db: DatabaseSync) =>
  db
    .prepare("PRAGMA table_info(notes)")
    .all()
    .map((column) => column.name);

test("An upgrade runs once and keeps a complete copy of the database from before it", () => {
  const { db, file, backups } = copy();
  db.exec("INSERT INTO meta VALUES('kept','yes')");
  migrate(db, file, [addColour], 5);
  assert.equal(versionOf(db), 8);
  assert.ok(columns(db).includes("colour"));
  assert.deepEqual(backups(), ["before-v8-5.db"]);
  const before = new DatabaseSync(join(file, "..", "backups", "before-v8-5.db"), { readOnly: true });
  assert.equal(versionOf(before), 7);
  assert.equal(before.prepare("SELECT value FROM meta WHERE key='kept'").get()?.value, "yes");
  before.close();
  migrate(db, file, [addColour], 6);
  assert.equal(backups().length, 1);
  db.close();
});

test("A failed upgrade changes nothing, including the steps that worked", () => {
  const { db, file } = copy();
  const broken: Migration = { version: 9, up: (db) => db.exec("INSERT INTO nowhere VALUES(1)") };
  assert.throws(() => migrate(db, file, [addColour, broken]));
  assert.equal(versionOf(db), 7);
  assert.ok(!columns(db).includes("colour"));
  db.close();
});

test("Only a duplicate is a conflict; any other broken rule is an internal error", () => {
  const code = (work: () => unknown) => {
    try {
      work();
    } catch (error) {
      return toAppError(error).code;
    }
  };
  insert("meta", { key: "once", value: "1" });
  assert.equal(
    code(() => insert("meta", { key: "once", value: "2" })),
    "conflict",
  );
  assert.equal(
    code(() => insert("milestones", { goal_id: 999, title: "x", done: false, sort: 0 })),
    "internal",
  );
});

test("An unexpected failure is logged in full but tells the caller nothing", async (t) => {
  const { read } = await import("../../server/http/handlers");
  const log = t.mock.method(console, "error", () => {});
  const cause = new Error("secret detail");
  const GET = read(() => {
    throw cause;
  });
  const cookie = await login(a);
  const response = await GET(request("me", "GET", cookie), noParams);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "internal" });
  assert.ok(log.mock.calls[0].arguments.some((value: unknown) => value === cause));
  // A refusal is part of normal use, so it is not logged.
  await call("tasks/999", "DELETE", cookie, undefined, 404);
  assert.equal(log.mock.callCount(), 1);
});
