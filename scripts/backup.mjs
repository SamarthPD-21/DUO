import { chmodSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { backup, DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DATA_DIR, DB_PATH } from "../lib/server/config.mjs";
process.umask(0o077);
const dir = join(DATA_DIR, "backups");
const path = join(dir, `planner-${Date.now()}-${randomUUID()}.db`);
const temp = path + ".partial";
try {
  const source = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chmodSync(dir, 0o700);
    await backup(source, temp);
  } finally {
    source.close();
  }
  chmodSync(temp, 0o600);
  const copy = new DatabaseSync(temp, { readOnly: true });
  try {
    const rows = copy.prepare("PRAGMA integrity_check").all();
    if (
      rows.length !== 1 ||
      rows[0].integrity_check !== "ok" ||
      copy.prepare("PRAGMA foreign_key_check").get()
    ) {
      throw new Error("Backup verification failed");
    }
  } finally {
    copy.close();
  }
  renameSync(temp, path);
  console.log("Backup written to " + path);
} finally {
  for (const suffix of ["", "-wal", "-shm"]) rmSync(temp + suffix, { force: true });
}
