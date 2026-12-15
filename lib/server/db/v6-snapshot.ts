import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { U } from "../../types";
import { columns, tables, users, type Row, type Table } from "./v6-tables";

/**
 * Reads a version 6 snapshot: checks its integrity and shape, loads every row in key order,
 * counts rows per person and fingerprints the data together with the credentials and time zone.
 */
export function inspect(db: DatabaseSync, auth: Buffer | null, tz: string) {
  const check = db.prepare("PRAGMA integrity_check").all();
  if (
    check.length !== 1 ||
    check[0].integrity_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get()
  )
    throw new Error("Invalid snapshot integrity or foreign keys");
  // Version 6 only added two indexes, so a database still at version 5 has identical tables and data.
  const version = db.prepare("PRAGMA user_version").get()?.user_version;
  if (version !== 5 && version !== 6) throw new Error("Expected schema version 5 or 6");
  const count = db
    .prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .get();
  if (count?.n !== tables.length) throw new Error("Unexpected v6 tables");
  const hash = createHash("sha256");
  function add(values: unknown[]) {
    const bytes = Buffer.from(JSON.stringify(values));
    const size = Buffer.alloc(4);
    size.writeUInt32BE(bytes.length);
    hash.update(size).update(bytes);
  }
  add([6, ...tables]);
  const data = new Map<Table, { order: string; rows: Row[] }>();
  const counts: Record<string, number> = {};
  const perUser: Record<string, Record<U, number>> = {};
  for (const table of tables) {
    const info = db.prepare(`PRAGMA table_info(${table})`).all();
    const fields = columns[table].split(",");
    if (fields.length !== info.length || fields.some((c) => !info.some((r) => r.name === c)))
      throw new Error("Unexpected columns in " + table);
    const order =
      table === "judge_solves"
        ? "user_id,platform,problem_key"
        : info
            .filter((r) => r.pk)
            .sort((a, b) => Number(a.pk) - Number(b.pk))
            .map((r) => r.name)
            .join(",");
    if (!order) throw new Error("Missing primary key in " + table);
    const types = fields.map((c) => `typeof(${c}) AS type_${c}`).join(",");
    const rows = db.prepare(`SELECT ${columns[table]},${types} FROM ${table} ORDER BY ${order}`).all();
    data.set(table, { order, rows });
    counts[table] = rows.length;
    const totals = { samu: 0, sansu: 0 };
    perUser[table] = totals;
    add([table, rows.length]);
    for (const row of rows) {
      const owner =
        row.user_id ??
        row.created_by ??
        row.from_user ??
        row.who ??
        (table === "milestones"
          ? db.prepare("SELECT user_id FROM goals WHERE id=?").get(row.goal_id)?.user_id
          : null);
      for (const u of users) if (owner === u || owner === "both") totals[u]++;
      add(fields.map((c) => [row["type_" + c], row[c]]));
      for (const field of fields) delete row["type_" + field];
    }
  }
  add([auth === null ? "missing" : "bytes", auth?.toString("base64"), tz]);
  return { data, counts, perUser, fingerprint: hash.digest("hex") };
}
export type Snapshot = ReturnType<typeof inspect>;
