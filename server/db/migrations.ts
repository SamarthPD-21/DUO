import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

/** One step from `version - 1` to `version`. Steps are never edited after release; add a new one instead. */
export type Migration = { version: number; up: (db: DatabaseSync) => void };

/** Changes made since the baseline in schema.ts, oldest first. */
export const MIGRATIONS: readonly Migration[] = [];

export function versionOf(db: DatabaseSync): number {
  return Number(db.prepare("PRAGMA user_version").get()?.user_version);
}

/**
 * Brings an older database up to date. A full copy is written to backups/ first, and all steps run in one
 * transaction, so a failed upgrade leaves the database exactly as it was.
 */
export function migrate(
  db: DatabaseSync,
  path: string,
  migrations: readonly Migration[] = MIGRATIONS,
  now = Date.now(),
): void {
  const from = versionOf(db);
  const pending = migrations.filter((step) => step.version > from);
  if (pending.length === 0) return;

  const backups = join(dirname(path), "backups");
  mkdirSync(backups, { recursive: true, mode: 0o700 });
  db.prepare("VACUUM INTO ?").run(join(backups, `before-v${pending[0].version}-${now}.db`));

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const step of pending) {
      step.up(db);
      db.exec(`PRAGMA user_version=${step.version}`);
    }
    if (db.prepare("PRAGMA foreign_key_check").get()) throw new Error("Upgrade broke a link between records");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
