import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "../config";
import { SCHEMA_SQL, SCHEMA_VERSION } from "./schema";

export type OpenOptions = { readOnly?: boolean };

export function openDatabase(path = DB_PATH, options: OpenOptions = {}): DatabaseSync {
  if (!existsSync(path)) throw new Error("Database does not exist");
  if (!options.readOnly) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    chmodSync(dirname(path), 0o700);
  }
  const db = options.readOnly
    ? new DatabaseSync(path, { readOnly: true })
    : new DatabaseSync(pathToFileURL(path).href + "?mode=rw");
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
    if (!options.readOnly) db.exec("PRAGMA journal_mode=WAL;");
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function verifySchema(db: DatabaseSync, expected = process.env.DUO_TZ || "Asia/Kolkata"): void {
  const versionRow = db.prepare("PRAGMA user_version").get() as { user_version: number };
  if (Number(versionRow.user_version) !== SCHEMA_VERSION)
    throw new Error("Wrong database schema version");
  const required = [
    "people",
    "sessions",
    "lockouts",
    "meta",
    "tracks",
    "intentions",
    "marks",
    "tasks",
    "focus",
    "checkins",
    "goals",
    "milestones",
    "deadlines",
    "classes",
    "blocks",
    "notes",
    "cheers",
    "judges",
    "judge_handles",
    "judge_attempts",
    "judge_stats",
    "judge_solves",
    "problem_log",
    "contests",
    "contest_plans",
    "feeds",
  ];
  for (const table of required) {
    const row = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!row) throw new Error("Wrong database schema");
  }
  if (db.prepare("SELECT count(*) n FROM people").get()?.n !== 2)
    throw new Error("Database is unconfigured");
  const integrity = db.prepare("PRAGMA integrity_check").all() as Array<{ integrity_check: string }>;
  if (integrity.length !== 1 || integrity[0].integrity_check !== "ok")
    throw new Error("Database integrity check failed");
  if (db.prepare("PRAGMA foreign_key_check").all().length)
    throw new Error("Database foreign key check failed");
  const timezone = db.prepare("SELECT value FROM meta WHERE key='timezone'").get() as
    { value: string } | undefined;
  if (!timezone || timezone.value !== expected) throw new Error("Database timezone mismatch");
}

export function createFreshDatabase(
  path = DB_PATH,
  credentials: { samu: { salt: Buffer; hash: Buffer }; sansu: { salt: Buffer; hash: Buffer } },
): DatabaseSync {
  if (existsSync(path)) throw new Error("Database already exists");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  chmodSync(dirname(path), 0o700);
  const db = new DatabaseSync(path);
  try {
    db.exec("BEGIN IMMEDIATE");
    db.exec(SCHEMA_SQL);
    const person = db.prepare("INSERT INTO people(id,salt,hash,revision,target) VALUES(?,?,?,?,3)");
    person.run("samu", credentials.samu.salt, credentials.samu.hash, 1);
    person.run("sansu", credentials.sansu.salt, credentials.sansu.hash, 1);
    for (const user of ["samu", "sansu"] as const) {
      const track = db.prepare("INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)");
      track.run(user, "GSoC", "", "#206149", 0);
      track.run(user, "LFX", "", "#206149", 1);
      track.run(user, "College", "", "#206149", 2);
      track.run(user, "DSA", "", "#206149", 3);
    }
    db.exec("INSERT INTO feeds(platform,attempted_at) SELECT platform,0 FROM judges");
    db.prepare("INSERT INTO meta(key,value) VALUES('timezone',?)").run(
      process.env.DUO_TZ || "Asia/Kolkata",
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
  chmodSync(path, 0o600);
  return db;
}
