import test from "node:test";
import assert from "node:assert/strict";
import { createHash, scryptSync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { existsSync, writeFileSync, readFileSync, readdirSync, copyFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { schema } from "./fixtures/v6";
import { dir, path, temp, cli, a, b, twice, call, login } from "./harness";

function record(value: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(value, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 67108864 });
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}
const auth = JSON.stringify({ samu: record(a), sansu: record(b) });
function legacy(folder: string) {
  const db = new DatabaseSync(join(folder, "duo.db"));
  db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;" + schema + "PRAGMA user_version=6");
  writeFileSync(join(folder, "auth.json"), auth);
  db.exec(
    "INSERT INTO tracks(id,user_id,name,emoji,color,sort) VALUES(40,'samu','Legacy','🌍', '#206149',3)",
  );
  db.exec(
    "INSERT INTO tracks(id,user_id,name,emoji,color,sort) VALUES(41,'sansu','Legacy','🌍', '#206149',3)",
  );
  db.exec(
    `INSERT INTO tasks(id,user_id,date,title,track_id,est_minutes,priority,done,done_at,created_at)
      VALUES(5,'samu','2026-12-15','Parser issue',40,25,2,0,NULL,1)`,
  );
  db.exec(
    `INSERT INTO day_goals(id,user_id,date,title,track_id,done,done_at,sort,created_at) VALUES(5,'sansu',
      '2026-12-15','Guide',41,0,NULL,0,1)`,
  );
  db.exec("INSERT INTO dsa_settings(user_id,daily_target) VALUES('samu',4)");
  db.exec("INSERT INTO app_meta(key,value) VALUES('seeded','1')");
  db.exec(
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES('expired','sansu',1,2)",
  );
  db.exec("INSERT INTO lockouts(ip,failed,locked_until) VALUES('203.0.113.9',3,4102444800000)");
  db.exec(
    `INSERT INTO focus_sessions(id,user_id,track_id,task_id,date,minutes,note,created_at) VALUES(1,'sansu',
      41,NULL,'2026-12-15',15,'Unicode \u4e2d',1)`,
  );
  db.exec(
    `INSERT INTO checkins(user_id,date,energy,mood,hours,wins,blockers,tomorrow) VALUES('samu','2026-12-15',
      5,4,2.5,'\u2714','none','\u4f60\u597d')`,
  );
  db.exec(
    `INSERT INTO goals(id,user_id,track_id,title,description,target_date,status,created_at) VALUES(1,'samu',
      40,'Goal','Desc','2026-12-20','active',1)`,
  );
  db.exec("INSERT INTO milestones(id,goal_id,title,done,sort) VALUES(1,1,'Step',0,1)");
  db.exec(
    "INSERT INTO deadlines(id,title,date,who,note,is_estimate) VALUES(1,'D','2026-12-16','both','soon',1)",
  );
  db.exec(
    "INSERT INTO cheers(id,from_user,to_user,message,created_at,seen) VALUES(1,'samu','sansu','Hi',1,0)",
  );
  db.exec("INSERT INTO day_plans(user_id,date,mission) VALUES('samu','2026-12-15','Mission')");
  db.exec(
    `INSERT INTO day_goals(id,user_id,date,title,track_id,done,done_at,sort,created_at) VALUES(6,'samu',
      '2026-12-16','Second',40,0,NULL,1,1),(7,'sansu','2026-12-17','Third',41,0,NULL,2,1),(8,'samu',
      '2026-12-18','Fourth',40,0,NULL,3,1)`,
  );
  db.exec(
    `INSERT INTO classes(id,title,weekday,start_time,end_time,location,who,note,created_by,created_at)
      VALUES(1,'Class',1,'09:00','10:00','Room','both','N','samu',1)`,
  );
  db.exec(
    `INSERT INTO notes(id,title,body,pinned,version,created_by,updated_by,created_at,updated_at) VALUES(1,
      'N','\u4e16\u754c \uD83C\uDF0D',1,2,'samu','sansu',1,2)`,
  );
  db.exec(
    `INSERT INTO judge_handles(user_id,platform,handle,updated_at) VALUES('samu','leetcode','sam',1),
      ('sansu','codechef','chef',1)`,
  );
  db.exec("INSERT INTO judge_attempts(user_id,platform,last_attempt_at) VALUES('samu','leetcode',1)");
  db.exec(
    `INSERT INTO judge_stats(user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,
      rank_label,contests) VALUES('sansu','codechef',1,0,'failed',12,NULL,NULL,NULL,1500,1600,'4*',3)`,
  );
  db.exec(
    `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
      VALUES('sansu','codechef','cc1','CC','https://codechef.com/problems/CC','medium',1,'2026-12-15')`,
  );
  db.exec(
    `INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES('cc:START',
      'codechef','Start','https://codechef.com/START',4102444800000,7200,1)`,
  );
  db.exec(
    "INSERT INTO contest_plans(user_id,contest_id) VALUES('samu','cc:START'),('sansu','cc:START')",
  );
  db.exec(
    `INSERT INTO time_blocks(id,user_id,date,start_time,end_time,title,track_id,kind,done,created_at)
      VALUES(1,'samu','2026-12-15','23:30','23:59','Night',40,'other',0,1)`,
  );
  db.exec(
    `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
      VALUES('samu','leetcode','two-sum','Two Sum','https://leetcode.com/problems/two-sum/',NULL,
      1765760000000,'2026-12-15')`,
  );
  db.exec(
    `INSERT INTO problem_log(id,user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,
      revisit_on,created_at) VALUES(1,'sansu','Manual','','other','unknown','','manual note','2026-12-15',0,
      '2026-12-18',1)`,
  );
  db.prepare("INSERT INTO sessions VALUES(?,'sansu',1,4102444800000)").run(
    createHash("sha256").update("live").digest("hex"),
  );
  db.exec(`INSERT INTO day_goals VALUES
 (9,'sansu','2026-12-15','🌱',41,1,23,1,1),
 (10,'sansu','2026-12-15','🌳',41,0,NULL,2,1),
 (11,'sansu','2026-12-15','🌸',41,0,NULL,3,1)`);
  return db;
}
const run = (folder: string, input = "", extra: Record<string, string> = {}) =>
  cli("import-v6", input, [], folder, extra);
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
