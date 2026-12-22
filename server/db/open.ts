import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { DB_PATH, timeZone } from "@/server/config";
import { AppError } from "@/server/errors";
import type { UserId } from "@/shared/types";
import { migrate, MIGRATIONS, versionOf } from "./migrations";
import { BASE_VERSION, SCHEMA_SQL } from "./schema";

const STARTING_TRACKS = ["GSoC", "LFX", "College", "DSA"];

function unusable(reason: string): never {
  throw new AppError("unavailable", {}, { cause: new Error(reason) });
}

function verify(db: DatabaseSync): void {
  const expected = MIGRATIONS.at(-1)?.version ?? BASE_VERSION;
  const version = versionOf(db);
  if (version !== expected)
    unusable(`Database is version ${version}, but this app needs version ${expected}`);

  const tables = new Set(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((row) => row.name),
  );
  for (const [, table] of SCHEMA_SQL.matchAll(/CREATE TABLE (\w+)/g)) {
    if (!tables.has(table)) unusable(`Database has no ${table} table`);
  }
  if (db.prepare("SELECT count(*) AS n FROM people").get()?.n !== 2) unusable("Run npm run setup first");
  if (db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok")
    unusable("Database file is damaged");
  if (db.prepare("PRAGMA foreign_key_check").get()) unusable("Database has a broken link between records");
  const zone = db.prepare("SELECT value FROM meta WHERE key='timezone'").get()?.value;
  // Every stored date was decided in this zone, so changing it would move days around.
  if (zone !== timeZone()) unusable(`Database was set up for ${zone}, but DUO_TZ is ${timeZone()}`);
}

function makePrivate(path: string) {
  chmodSync(dirname(path), 0o700);
  chmodSync(path, 0o600);
}

/** Opens the planner, upgrades it if needed and refuses one that is not safe to use. */
export function openPlanner(path = DB_PATH): DatabaseSync {
  if (!existsSync(path)) unusable("Run npm run setup first");
  process.umask(0o077);
  makePrivate(path);
  // mode=rw: never create an empty database if the file disappears between the check and the open.
  const db = new DatabaseSync(`${pathToFileURL(path).href}?mode=rw`);
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
    if (versionOf(db) >= BASE_VERSION) migrate(db, path);
    verify(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

type NewCredential = { salt: Uint8Array; hash: Uint8Array };

export function createPlanner(path: string, credentials: Record<UserId, NewCredential>): void {
  if (existsSync(path)) throw new Error("Database already exists");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  try {
    db.exec("BEGIN IMMEDIATE");
    db.exec(SCHEMA_SQL);
    for (const step of MIGRATIONS) step.up(db);
    db.exec(`PRAGMA user_version=${MIGRATIONS.at(-1)?.version ?? BASE_VERSION}`);

    const person = db.prepare("INSERT INTO people(id,salt,hash) VALUES(?,?,?)");
    const track = db.prepare("INSERT INTO tracks(user_id,name,sort) VALUES(?,?,?)");
    for (const user of ["samu", "sansu"] as const) {
      person.run(user, credentials[user].salt, credentials[user].hash);
      STARTING_TRACKS.forEach((name, sort) => track.run(user, name, sort));
    }
    db.exec("INSERT INTO feeds(platform,attempted_at) SELECT platform,0 FROM judges");
    db.prepare("INSERT INTO meta(key,value) VALUES('timezone',?)").run(timeZone());
    db.exec("COMMIT");
  } finally {
    // Closing an unfinished transaction discards it.
    db.close();
  }
  makePrivate(path);
}
