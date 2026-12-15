import test from "node:test";
import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { existsSync, writeFileSync, readFileSync, readdirSync, copyFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { auth, legacy, run } from "./fixtures/legacy-install";
import { dir, path, temp, cli, a, b, twice, call, login } from "./harness";

test("WAL import, reconciliation and scratch restore", async () => {
  const folder = temp();
  const source = legacy(folder);
  const first = run(folder);
  assert.equal(first.status, 0, first.stderr);
  const report = JSON.parse(first.stdout.trim().split("\n").at(-1)!);
  assert.equal(Object.keys(report.counts).length, 24);
  assert.ok(Object.values(report.counts).every((n) => Number(n) > 0));
  assert.deepEqual(report.perUser.day_goals, { samu: 2, sansu: 5 });
  const db = new DatabaseSync(join(folder, "planner.db"));
  const backup = join(folder, "backups", readdirSync(join(folder, "backups"))[0]);
  for (const file of ["duo.db", "auth.json"]) {
    assert.equal(statSync(join(backup, file)).mode & 0o777, 0o600);
    copyFileSync(join(backup, file), join(dir, file));
  }
  assert.equal(readFileSync(join(dir, "auth.json"), "utf8"), auth);
  const mapped: Record<string, string> = {
    day_plans: "intentions",
    time_blocks: "blocks",
    focus_sessions: "focus",
  };
  for (const table of Object.keys(report.counts)) {
    const fields = source
      .prepare("PRAGMA table_info(" + table + ")")
      .all()
      .map((r) => String(r.name));
    let sql = "SELECT " + fields.join(",") + " FROM " + (mapped[table] ?? table);
    if (table === "day_goals")
      sql = "SELECT legacy_goal_id AS id," + fields.slice(1).join(",") + " FROM tasks WHERE pinned=1";
    if (table === "tasks") sql += " WHERE pinned=0";
    if (table === "app_meta") sql = "SELECT substr(key,4) AS key,value FROM meta WHERE key LIKE 'v6:%'";
    if (table === "dsa_settings")
      sql = "SELECT id AS user_id,target AS daily_target FROM people WHERE id='samu'";
    const order = " ORDER BY " + fields.join(",");
    assert.deepEqual(
      db.prepare(sql + order).all(),
      source.prepare("SELECT * FROM " + table + order).all(),
      table,
    );
  }
  assert.equal(db.prepare("SELECT target FROM people WHERE id='sansu'").get()?.target, 3);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM tasks ORDER BY legacy_goal_id")
      .all()
      .map((r) => r.id),
    [5, 6, 7, 8, 9, 10, 11, 12],
  );
  assert.equal(db.prepare("SELECT high_water FROM judge_stats").get()?.high_water, 12);
  db.exec("UPDATE notes SET title='Edited'");
  const repeat = run(folder);
  assert.equal(repeat.status, 0, repeat.stderr);
  assert.equal(db.prepare("SELECT title FROM notes").get()?.title, "Edited");
  source.exec("UPDATE notes SET title='Source changed'");
  assert.notEqual(run(folder).status, 0);
  assert.ok(!existsSync(join(folder, ".import-v6.lock")));
  source.close();
  db.close();
  const restored = run(dir);
  assert.equal(restored.status, 0, restored.stderr);
  const live = "duo_session=live";
  assert.equal((await call("me", "GET", live)).data.id, "sansu");
  await call("me", "GET", "", undefined, 403);
  assert.equal(cli("unlock").status, 0);
  await login(a);
  await login(b);
  const day = await call("day?date=2026-12-15", "GET", live);
  assert.equal(day.data.members.sansu.tasks.length, 4);
  await call("tasks/6", "PATCH", live, { title: "overflow edit" });
  assert.ok(existsSync(path));
});
test("Import lock, backup failure and interrupted publication", () => {
  for (const issue of ["lock", "backup", "foreign", "owner", "interrupt", "collision", "projection"]) {
    const folder = temp();
    const db = legacy(folder);
    if (issue === "lock") writeFileSync(join(folder, ".import-v6.lock"), "occupied");
    if (issue === "backup") writeFileSync(join(folder, "backups"), "blocked");
    if (issue === "foreign") db.exec("PRAGMA foreign_keys=OFF;UPDATE tasks SET track_id=999");
    if (issue === "owner") db.exec("UPDATE tasks SET track_id=41");
    const result = run(folder, "", {
      NODE_OPTIONS: "--import ./tests/unit/fixtures/import-fault.mjs",
      DUO_FAULT: issue,
    });
    assert.notEqual(result.status, 0, issue);
    assert.equal(existsSync(join(folder, "planner.db")), issue === "collision");
    if (issue === "collision") {
      const rival = new DatabaseSync(join(folder, "planner.db"), { readOnly: true });
      assert.equal(
        rival.prepare("SELECT value FROM meta WHERE key='import:v6'").get()?.value,
        "different",
      );
      rival.close();
    }
    if (issue === "projection") assert.match(result.stderr, /Projection mismatch/);
    assert.equal(existsSync(join(folder, ".import-v6.lock")), issue === "lock");
    assert.ok(!readdirSync(folder).some((name) => name.startsWith(".planner")));
    assert.equal(db.prepare("SELECT count(*) n FROM tasks").get()?.n, 1);
    assert.equal(readFileSync(join(folder, "auth.json"), "utf8"), auth);
    db.close();
  }
});
test("Hidden recovery and override bounds", () => {
  const folder = temp();
  legacy(folder).close();
  writeFileSync(join(folder, "auth.json"), "{invalid");
  assert.notEqual(run(folder, "", { DUO_SAMU_PASSWORD: "🐚".repeat(513) }).status, 0);
  const result = run(folder, twice(b), { DUO_SAMU_PASSWORD: "🐚".repeat(5) });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!result.stdout.includes(b));
  assert.equal(readFileSync(join(folder, "auth.json"), "utf8"), "{invalid");
  const db = new DatabaseSync(join(folder, "planner.db"), { readOnly: true });
  const row = db.prepare("SELECT salt,hash FROM people WHERE id='sansu'").get()!;
  assert.deepEqual(
    Buffer.from(row.hash as Uint8Array),
    scryptSync(b, row.salt as Uint8Array, 64, { N: 32768, maxmem: 67108864 }),
  );
  db.close();
});
test("Snapshot ignores subsequent live edits", () => {
  const folder = temp();
  const db = legacy(folder);
  const result = run(folder, "", {
    NODE_OPTIONS: "--import ./tests/unit/fixtures/import-fault.mjs",
    DUO_FAULT: "after-copy",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(db.prepare("SELECT title FROM notes").get()?.title, "changed after copy");
  assert.equal(readFileSync(join(folder, "auth.json"), "utf8"), "changed after copy");
  const planner = new DatabaseSync(join(folder, "planner.db"), { readOnly: true });
  assert.equal(planner.prepare("SELECT title FROM notes").get()?.title, "N");
  const stored = planner.prepare("SELECT hash FROM people WHERE id='samu'").get()!;
  assert.equal(Buffer.from(stored.hash as Uint8Array).toString("hex"), JSON.parse(auth).samu.hash);
  db.exec(
    "UPDATE notes SET title='N';UPDATE judge_solves SET rowid=rowid+100 WHERE platform='codechef'",
  );
  writeFileSync(join(folder, "auth.json"), auth);
  assert.equal(run(folder).status, 0);
  writeFileSync(join(folder, "auth.json"), auth + " ");
  assert.notEqual(run(folder).status, 0);
  db.close();
  planner.close();
});

test("A database still at version 5 imports the same way", () => {
  // Version 6 only added two indexes, so most real installs that never restarted are at version 5.
  const folder = temp();
  const source = legacy(folder);
  source.exec("PRAGMA user_version=5");
  source.close();
  const result = run(folder);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout.trim().split("\n").at(-1)!);
  assert.ok(Object.values(report.counts).every((n) => Number(n) > 0));
  assert.ok(existsSync(join(folder, "planner.db")));
});
