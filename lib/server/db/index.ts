import { chmodSync } from "node:fs";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { DB_PATH } from "../config";
import { openDatabase, verifySchema } from "./open";

type DbGlobal = typeof globalThis & { __duoDb?: DatabaseSync };
const root = globalThis as DbGlobal;
process.umask(0o077);

export function getDb(): DatabaseSync {
  if (root.__duoDb) return root.__duoDb;
  const db = openDatabase(DB_PATH);
  try {
    verifySchema(db);
    chmodSync(DB_PATH, 0o600);
  } catch (error) {
    db.close();
    throw error;
  }

  root.__duoDb = db;
  return db;
}

export function one<T>(
  db: DatabaseSync,
  sql: string,
  ...parameters: (string | number | null)[]
): T | undefined {
  const row = db.prepare(sql).get(...parameters);
  // node:sqlite rows have a null prototype, which React refuses to send to client components.
  return row === undefined ? undefined : ({ ...row } as T);
}

export function all<T>(db: DatabaseSync, sql: string, ...parameters: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...parameters).map((row) => ({ ...row }) as T);
}

export function run(
  db: DatabaseSync,
  sql: string,
  ...parameters: (string | number | null | Uint8Array)[]
) {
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
