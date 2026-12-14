import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { applyMigrations } from "@/lib/server/db/migrations";

test("fresh database migrates through schema and seed versions", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  applyMigrations(db);
  const version = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  assert.equal(Number(version.user_version), 6);
  assert.equal(Number((db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as { n: number }).n), 8);
  applyMigrations(db);
  assert.equal(Number((db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as { n: number }).n), 8);
  db.close();
});

test("schema checks date formats, text lengths, and distinct cheer users", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);

  assert.throws(() => db.prepare(
    `INSERT INTO tasks(user_id,date,title,created_at)
     VALUES('samu','2026-02-30','Task',1)`,
  ).run());
  assert.throws(() => db.prepare(
    `INSERT INTO focus_sessions(user_id,date,minutes,note,created_at)
     VALUES('samu','not-a-date',25,'',1)`,
  ).run());
  assert.throws(() => db.prepare(
    `INSERT INTO checkins(user_id,date,energy,mood,hours)
     VALUES('samu','2026-00-10',3,3,8)`,
  ).run());
  assert.throws(() => db.prepare(
    `INSERT INTO goals(user_id,title,target_date,created_at)
     VALUES('samu','Goal','2026-02-30',1)`,
  ).run());
  assert.throws(() => db.prepare(
    "INSERT INTO deadlines(title,date,who) VALUES('Deadline','2026-13-01','both')",
  ).run());
  assert.throws(() => db.prepare(
    `INSERT INTO cheers(from_user,to_user,message,created_at)
     VALUES('samu','samu','Self cheer',1)`,
  ).run());
  assert.throws(() => db.prepare(
    `INSERT INTO cheers(from_user,to_user,message,created_at)
     VALUES('samu','sansu',?,1)`,
  ).run("x".repeat(281)));

  db.close();
});

test("legacy version zero database preserves user rows through rebuild", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE tracks(
      id INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      color TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE tasks(
      id INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      track_id INTEGER REFERENCES tracks(id),
      est_minutes INTEGER NOT NULL DEFAULT 25,
      priority INTEGER NOT NULL DEFAULT 2,
      done INTEGER NOT NULL DEFAULT 0,
      done_at INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE goals(
      id INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL,
      track_id INTEGER REFERENCES tracks(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      target_date TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE milestones(
      id INTEGER PRIMARY KEY,
      goal_id INTEGER NOT NULL REFERENCES goals(id),
      title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      sort INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO tracks VALUES(40,'samu','Legacy','x','#123456',3);
    INSERT INTO tasks VALUES(50,'samu','2026-11-13','Keep me',40,30,1,1,42,43);
    INSERT INTO goals VALUES(60,'samu',40,'Legacy goal','desc',NULL,'active',44);
    INSERT INTO milestones VALUES(70,60,'Legacy milestone',1,2);
  `);
  applyMigrations(db);
  const preservedTask = db
    .prepare("SELECT id,title,track_id,done FROM tasks WHERE id=50")
    .get() as { id: number; title: string; track_id: number; done: number };
  const preservedMilestone = db
    .prepare("SELECT id,title,goal_id FROM milestones WHERE id=70")
    .get() as { id: number; title: string; goal_id: number };
  assert.equal(preservedTask.id, 50);
  assert.equal(preservedTask.title, "Keep me");
  assert.equal(preservedTask.track_id, 40);
  assert.equal(preservedTask.done, 1);
  assert.equal(preservedMilestone.id, 70);
  assert.equal(preservedMilestone.title, "Legacy milestone");
  assert.equal(preservedMilestone.goal_id, 60);
  const trackCount = db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as {
    n: number;
  };
  assert.equal(Number(trackCount.n), 1);
  const version = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  assert.equal(Number(version.user_version), 6);
  db.close();
});

// The exact schema the first release created, including its indexes. Renamed tables keep their
// index names, so a rebuild that does not drop them collides with the new schema.
const FIRST_RELEASE_SCHEMA = `
  CREATE TABLE schema_migrations(
    version INTEGER PRIMARY KEY,
    applied_at INTEGER NOT NULL
  );
  INSERT INTO schema_migrations VALUES(1, 1);
  CREATE TABLE sessions(
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE lockouts(
    ip TEXT PRIMARY KEY,
    failed INTEGER NOT NULL,
    locked_until INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE tracks(
    id INTEGER PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    emoji TEXT NOT NULL,
    color TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE tasks(
    id INTEGER PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
    est_minutes INTEGER NOT NULL DEFAULT 25,
    priority INTEGER NOT NULL DEFAULT 2,
    done INTEGER NOT NULL DEFAULT 0,
    done_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE focus_sessions(
    id INTEGER PRIMARY KEY,
    user_id TEXT NOT NULL,
    track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
    task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
    date TEXT NOT NULL,
    minutes INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE TABLE checkins(
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    energy INTEGER NOT NULL,
    mood INTEGER NOT NULL,
    hours REAL NOT NULL,
    wins TEXT NOT NULL DEFAULT '',
    blockers TEXT NOT NULL DEFAULT '',
    tomorrow TEXT NOT NULL DEFAULT '',
    PRIMARY KEY(user_id,date)
  );
  CREATE TABLE goals(
    id INTEGER PRIMARY KEY,
    user_id TEXT NOT NULL,
    track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    target_date TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL
  );
  CREATE TABLE milestones(
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE deadlines(
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    who TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    is_estimate INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE cheers(
    id INTEGER PRIMARY KEY,
    from_user TEXT NOT NULL,
    to_user TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX tasks_user_date ON tasks(user_id,date);
  CREATE INDEX focus_user_date ON focus_sessions(user_id,date);
`;

test("a database created by the first release upgrades with its indexes and rows intact", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(FIRST_RELEASE_SCHEMA);
  db.exec(`
    INSERT INTO tracks VALUES(1,'samu','Kaggle','🏅','#f59e0b',0);
    INSERT INTO tasks VALUES(2,'samu','2026-11-12','Kaggle notebook',1,60,1,1,10,9);
    INSERT INTO focus_sessions VALUES(3,'samu',1,2,'2026-11-12',30,'',11);
    INSERT INTO checkins VALUES('sansu','2026-11-12',4,5,6,'lecture notes','','GSoC research');
    INSERT INTO cheers VALUES(4,'samu','sansu','Proud of you',12,0);
  `);

  applyMigrations(db);

  const count = (table: string) => Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
  assert.equal(count("tasks"), 1);
  assert.equal(count("focus_sessions"), 1);
  assert.equal(count("checkins"), 1);
  assert.equal(count("cheers"), 1);
  // Existing data means the starter content is not added on top of it.
  assert.equal(count("tracks"), 1);

  const leftovers = db
    .prepare("SELECT name FROM sqlite_master WHERE name LIKE 'legacy_%' OR name = 'schema_migrations'")
    .all();
  assert.deepEqual(leftovers, []);

  const indexes = db
    .prepare("SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND name=?")
    .get("tasks_user_date") as { name: string; tbl_name: string } | undefined;
  assert.equal(indexes?.tbl_name, "tasks");
  db.close();
});

test("a database already at version 2 without integrity checks is rebuilt with them", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(FIRST_RELEASE_SCHEMA);
  db.exec(`
    DROP TABLE schema_migrations;
    CREATE TABLE app_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO app_meta VALUES('seeded','1');
    INSERT INTO tracks VALUES(1,'samu','Kaggle','🏅','#f59e0b',0);
    INSERT INTO tasks VALUES(2,'samu','2019-12-30','Planned long ago',1,60,1,0,NULL,9);
    INSERT INTO cheers VALUES(3,'samu','sansu','Proud of you',12,0);
    PRAGMA user_version=2;
  `);

  applyMigrations(db);

  const version = db.prepare("PRAGMA user_version").get() as { user_version: number };
  assert.equal(Number(version.user_version), 6);
  // Old rows survive, including dates outside the range the API accepts today.
  const task = db.prepare("SELECT title, date FROM tasks WHERE id=2").get() as { title: string; date: string };
  assert.deepEqual({ ...task }, { title: "Planned long ago", date: "2019-12-30" });
  const seeded = db.prepare("SELECT value FROM app_meta WHERE key='seeded'").get() as { value: string };
  assert.equal(seeded.value, "1");
  // The rebuilt tables now enforce the checks.
  assert.throws(() =>
    db.prepare("INSERT INTO cheers(from_user,to_user,message,created_at) VALUES('samu','samu','Self',1)").run(),
  );
  db.close();
});

test("an up-to-date database is not rebuilt again", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);
  const before = db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as { n: number };
  db.exec("PRAGMA user_version=2");

  applyMigrations(db);

  const after = db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as { n: number };
  assert.equal(Number(after.n), Number(before.n));
  const version = db.prepare("PRAGMA user_version").get() as { user_version: number };
  assert.equal(Number(version.user_version), 6);
  db.close();
});

test("a version 3 database gains the new tables without rebuilding the old ones", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);
  db.exec(`
    DROP TABLE day_plans; DROP TABLE day_goals; DROP TABLE classes; DROP TABLE notes;
    CREATE INDEX rebuild_marker ON tasks(title);
    INSERT INTO tasks(user_id,date,title,est_minutes,priority,done,created_at)
      VALUES('samu','2026-11-01','Kept as is',25,2,0,1);
    PRAGMA user_version=3;
  `);
  const markerExists = () =>
    db.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='rebuild_marker'").get() !== undefined;

  applyMigrations(db);
  assert.equal(markerExists(), true, "existing tables were rebuilt");
  assert.equal(Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version), 6);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE name='day_goals'").get());

  // A later integrity check must also see the upgraded tables as current.
  db.exec("PRAGMA user_version=2");
  applyMigrations(db);
  assert.equal(markerExists(), true, "upgraded tables were treated as outdated");
  db.close();
});

test("the v4 to v5 migration preserves existing tables and adds v5 tables identically", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);
  db.exec(`
    DROP TABLE time_blocks;
    DROP TABLE contest_plans;
    DROP TABLE contests;
    DROP TABLE problem_log;
    DROP TABLE dsa_settings;
    DROP TABLE judge_solves;
    DROP TABLE judge_stats;
    DROP TABLE judge_handles;
    CREATE INDEX v4_marker ON tasks(title);
    INSERT INTO tasks(user_id,date,title,created_at)
      VALUES('samu','2026-12-01','Kept during v5',10);
    PRAGMA user_version=4;
  `);
  const oldTaskSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='tasks'")
    .get() as { sql: string }).sql;

  applyMigrations(db);

  const version = db.prepare("PRAGMA user_version").get() as { user_version: number };
  assert.equal(Number(version.user_version), 6);
  assert.equal(
    (db.prepare("SELECT title FROM tasks WHERE date='2026-12-01'").get() as { title: string }).title,
    "Kept during v5",
  );
  assert.equal(
    (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='tasks'")
      .get() as { sql: string }).sql,
    oldTaskSql,
  );
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='v4_marker'").get());

  const fresh = new DatabaseSync(":memory:");
  applyMigrations(fresh);
  for (const table of [
    "judge_handles",
    "judge_stats",
    "judge_solves",
    "dsa_settings",
    "problem_log",
    "contests",
    "contest_plans",
    "time_blocks",
  ]) {
    const migratedSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?")
      .get(table) as { sql: string }).sql;
    const freshSql = (fresh.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?")
      .get(table) as { sql: string }).sql;
    assert.equal(migratedSql.replace(/\s+/g, " ").trim(), freshSql.replace(/\s+/g, " ").trim());
  }
  fresh.close();
  db.close();
});

test("a database that ran version 4 without the date indexes gets them", () => {
  const db = new DatabaseSync(":memory:");
  applyMigrations(db);
  db.exec("DROP INDEX day_goals_date; DROP INDEX day_plans_date; PRAGMA user_version=5");
  applyMigrations(db);
  const names = (db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as Array<{ name: string }>)
    .map((row) => row.name);
  assert.ok(names.includes("day_goals_date") && names.includes("day_plans_date"));
  db.close();
});
