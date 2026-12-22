import type { DatabaseSync } from "node:sqlite";
import { openPlanner } from "./open";

type Value = string | number | null | Uint8Array;
type Columns = Record<string, Value | boolean | undefined>;

// Development reloads modules, so the open connection is kept outside them.
const shared = globalThis as typeof globalThis & { duoDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  return (shared.duoDb ??= openPlanner());
}

// node:sqlite rows have a null prototype, which React refuses to send to client components.
export function one<T>(sql: string, ...values: Value[]): T | undefined {
  const row = getDb()
    .prepare(sql)
    .get(...values);
  return row && ({ ...row } as T);
}

export function all<T>(sql: string, ...values: Value[]): T[] {
  return getDb()
    .prepare(sql)
    .all(...values)
    .map((row) => ({ ...row }) as T);
}

export function run(sql: string, ...values: Value[]) {
  return getDb()
    .prepare(sql)
    .run(...values);
}

/** Runs the work as one unit: everything is saved, or nothing is. */
export function tx<T>(work: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function present(columns: Columns): [string, Value][] {
  return Object.entries(columns).flatMap(([name, value]) =>
    value === undefined ? [] : [[name, typeof value === "boolean" ? Number(value) : value]],
  );
}

/** Adds a row and returns its id. Table and column names come from code, never from a caller. */
export function insert(table: string, columns: Columns): number {
  const entries = present(columns);
  const names = entries.map(([name]) => name).join(",");
  const slots = entries.map(() => "?").join(",");
  return Number(
    run(`INSERT INTO ${table}(${names}) VALUES(${slots})`, ...entries.map(([, value]) => value))
      .lastInsertRowid,
  );
}

/** Changes the given columns of one row, leaving undefined ones alone. */
export function update(table: string, id: number, columns: Columns): void {
  const entries = present(columns);
  if (entries.length === 0) return;
  const assignments = entries.map(([name]) => `${name}=?`).join(",");
  run(`UPDATE ${table} SET ${assignments} WHERE id=?`, ...entries.map(([, value]) => value), id);
}
