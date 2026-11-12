import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "./config";
type DbGlobal = typeof globalThis & {
  __duoDb?: DatabaseSync;
};
const root = globalThis as DbGlobal;
function seed(db: DatabaseSync) {
  const count = Number(
    (db.prepare("SELECT COUNT(*) AS n FROM tracks").get() as {
      n: number;
    }).n,
  );
  if (count > 0) {
    return;
  }
  const insertTrack = db.prepare(
    "INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)",
  );
  const tracks: Record<string, number> = {};
  for (
    const [user, rows] of Object.entries({
      samu: [
        ["Kaggle (Expert → Master)", "🏅", "#f59e0b"],
        ["GSoC", "🌞", "#fbbf24"],
        ["LFX", "🐧", "#f97316"],
        ["Work/Projects", "💼", "#f59e0b"],
      ],
      sansu: [["Work", "💼", "#fb7185"], ["Studies", "📚", "#f472b6"], [
        "GSoC",
        "🌞",
        "#f9a8d4",
      ], ["LFX", "🐧", "#e879f9"]],
    })
  ) {
    rows.forEach(([name, emoji, color], i) => {
      const result = insertTrack.run(user, name, emoji, color, i);
      tracks[`${user}:${name}`] = Number(result.lastInsertRowid);
    });
  }
  const insertGoal = db.prepare(
    "INSERT INTO goals(user_id,track_id,title,description,target_date,status,created_at) VALUES(?,?,?, ?,NULL,'active',?)",
  );
  const insertMilestone = db.prepare(
    "INSERT INTO milestones(goal_id,title,done,sort) VALUES(?,?,0,?)",
  );
  const goals = [
    ["samu", "Kaggle Master", "Kaggle (Expert → Master)", [
      "Choose a competition",
      "Build a strong baseline",
      "Iterate with validation",
      "Reach Master tier",
    ]],
    ["samu", "Get selected for GSoC 2027", "GSoC", [
      "Explore organizations",
      "Contribute to a project",
      "Draft proposal",
    ]],
    ["samu", "Land an LFX mentorship", "LFX", [
      "Choose a project",
      "Make contributions",
      "Apply for mentorship",
    ]],
    ["sansu", "Get selected for GSoC 2027", "GSoC", [
      "Explore organizations",
      "Contribute to a project",
      "Draft proposal",
    ]],
    ["sansu", "Land an LFX mentorship", "LFX", [
      "Choose a project",
      "Make contributions",
      "Apply for mentorship",
    ]],
    ["sansu", "Ace this semester", "Studies", [
      "Plan the semester",
      "Keep up with coursework",
      "Revise before exams",
    ]],
  ] as const;
  for (const [user, title, track, milestones] of goals) {
    const id = Number(
      insertGoal.run(user, tracks[`${user}:${track}`], title, "", Date.now())
        .lastInsertRowid,
    );
    milestones.forEach((m, i) => insertMilestone.run(id, m, i));
  }
  const insertDeadline = db.prepare(
    "INSERT INTO deadlines(title,date,who,note,is_estimate) VALUES(?,?,?,?,1)",
  );
  [[
    "GSoC 2027 organizations announced",
    "2027-02-20",
    "both",
    "Approximate date — verify",
  ], [
    "GSoC 2027 contributor applications open",
    "2027-03-16",
    "both",
    "Approximate date — verify",
  ], [
    "GSoC 2027 contributor applications close",
    "2027-03-31",
    "both",
    "Approximate date — verify",
  ], [
    "LFX Spring 2027 applications close",
    "2027-02-10",
    "both",
    "Approximate date — verify",
  ]].forEach((x) => insertDeadline.run(...x));
}
export function getDb(): DatabaseSync {
  if (root.__duoDb) {
    return root.__duoDb;
  }
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,applied_at INTEGER NOT NULL);
    INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES(1,strftime('%s','now')*1000);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS lockouts(ip TEXT PRIMARY KEY,failed INTEGER NOT NULL,locked_until INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS tracks(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL,name TEXT NOT NULL,emoji TEXT NOT NULL,color TEXT NOT NULL,sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL,date TEXT NOT NULL,title TEXT NOT NULL,track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,est_minutes INTEGER NOT NULL DEFAULT 25,priority INTEGER NOT NULL DEFAULT 2,done INTEGER NOT NULL DEFAULT 0,done_at INTEGER,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS focus_sessions(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL,track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,date TEXT NOT NULL,minutes INTEGER NOT NULL,note TEXT NOT NULL DEFAULT '',created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS checkins(user_id TEXT NOT NULL,date TEXT NOT NULL,energy INTEGER NOT NULL,mood INTEGER NOT NULL,hours REAL NOT NULL,wins TEXT NOT NULL DEFAULT '',blockers TEXT NOT NULL DEFAULT '',tomorrow TEXT NOT NULL DEFAULT '',PRIMARY KEY(user_id,date));
    CREATE TABLE IF NOT EXISTS goals(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL,track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',target_date TEXT,status TEXT NOT NULL DEFAULT 'active',created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS milestones(id INTEGER PRIMARY KEY,goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,title TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0,sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS deadlines(id INTEGER PRIMARY KEY,title TEXT NOT NULL,date TEXT NOT NULL,who TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',is_estimate INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS cheers(id INTEGER PRIMARY KEY,from_user TEXT NOT NULL,to_user TEXT NOT NULL,message TEXT NOT NULL,created_at INTEGER NOT NULL,seen INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS tasks_user_date ON tasks(user_id,date);
    CREATE INDEX IF NOT EXISTS focus_user_date ON focus_sessions(user_id,date);
  `);
  seed(db);
  root.__duoDb = db;
  return db;
}
