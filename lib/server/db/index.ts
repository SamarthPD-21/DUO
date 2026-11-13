import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { DB_PATH } from "../config";
import { applyMigrations } from "./migrations";

type DbGlobal = typeof globalThis & { __duoDb?: DatabaseSync };
const root = globalThis as DbGlobal;
process.umask(0o077);

export function getDb(): DatabaseSync {
  if (root.__duoDb) return root.__duoDb;
  mkdirSync(dirname(DB_PATH), { recursive: true, mode: 0o700 });
  chmodSync(dirname(DB_PATH), 0o700);
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
  applyMigrations(db);
  chmodSync(DB_PATH, 0o600);
  root.__duoDb = db;
  return db;
}

export function one<T>(db: DatabaseSync, sql: string, ...parameters: (string | number | null)[]): T | undefined {
  return db.prepare(sql).get(...parameters) as T | undefined;
}

export function all<T>(db: DatabaseSync, sql: string, ...parameters: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...parameters) as T[];
}

export function run(db: DatabaseSync, sql: string, ...parameters: (string | number | null)[]) {
  return db.prepare(sql).run(...parameters);
}

export function tx<T>(db: DatabaseSync, operation: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function statement(db: DatabaseSync, sql: string): StatementSync {
  return db.prepare(sql);
}
