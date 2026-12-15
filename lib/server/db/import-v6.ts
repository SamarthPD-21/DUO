import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  copyFileSync,
  linkSync,
  unlinkSync,
  openSync,
  closeSync,
  fsyncSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { backup, DatabaseSync } from "node:sqlite";
import { verifySchema } from "./open";
import type { U } from "../../types";
import { resolveCredentials } from "./v6-credentials";
import { populate } from "./v6-populate";
import { inspect, type Snapshot } from "./v6-snapshot";
import { verifyFile, verifyProjection } from "./v6-verify";

type ImportOptions = {
  dataDir?: string;
  timeZone?: string;
  passwords?: Partial<Record<U, string>>;
  now?: number;
  prompt?: (user: U) => Promise<string>;
};

export async function importV6(options: ImportOptions = {}) {
  const dir = options.dataDir ?? process.env.DUO_DATA_DIR ?? join(process.cwd(), "data");
  const tz = options.timeZone ?? process.env.DUO_TZ ?? "Asia/Kolkata";
  const lock = join(dir, ".import-v6.lock");
  const output = join(dir, "planner.db");
  const nonce = randomUUID();
  const temp = join(dir, ".planner.db.import-" + nonce);
  const fd = openSync(lock, "wx", 0o600);
  try {
    const backups = join(dir, "backups");
    mkdirSync(backups, { recursive: true, mode: 0o700 });
    chmodSync(backups, 0o700);
    const stamp = new Date(options.now ?? Date.now()).toISOString().replaceAll(":", "-");
    const folder = join(backups, "v6-" + stamp + "-" + nonce);
    mkdirSync(folder, { mode: 0o700 });
    const file = join(folder, "duo.db");
    const live = new DatabaseSync(join(dir, "duo.db"), { readOnly: true });
    try {
      await backup(live, file);
    } finally {
      live.close();
    }
    chmodSync(file, 0o600);
    const auth = join(folder, "auth.json");
    const original = join(dir, "auth.json");
    if (existsSync(original)) {
      copyFileSync(original, auth);
      chmodSync(auth, 0o600);
    }
    const bytes = existsSync(auth) ? readFileSync(auth) : null;
    const copy = new DatabaseSync(file, { readOnly: true });
    let snapshot: Snapshot;
    try {
      snapshot = inspect(copy, bytes, tz);
    } finally {
      copy.close();
    }
    const { counts, perUser, fingerprint } = snapshot;
    const report = { counts, perUser, fingerprint, backup: file };
    if (existsSync(output)) {
      verifyFile(output, tz, snapshot, false);
      return report;
    }
    const records = await resolveCredentials(bytes, options);
    const db = new DatabaseSync(temp);
    try {
      chmodSync(temp, 0o600);
      db.exec("PRAGMA journal_mode=DELETE;PRAGMA foreign_keys=ON;BEGIN IMMEDIATE");
      populate(db, snapshot, records, tz);
      verifySchema(db, tz);
      verifyProjection(db, snapshot);
      db.exec("COMMIT");
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    } finally {
      db.close();
    }
    verifyFile(temp, tz, snapshot, true);
    try {
      linkSync(temp, output);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      verifyFile(output, tz, snapshot, false);
    }
    unlinkSync(temp);
    const directory = openSync(dir, "r");
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
    return report;
  } finally {
    try {
      for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(temp + suffix, { force: true });
    } finally {
      closeSync(fd);
      unlinkSync(lock);
    }
  }
}
