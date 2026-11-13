import { chmod, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { DATA_DIR, DB_PATH } from "../lib/server/config.mjs";

if (!existsSync(DB_PATH)) {
  throw new Error(`Database does not exist: ${DB_PATH}`);
}
const backupDir = join(DATA_DIR, "backups");
await mkdir(backupDir, { recursive: true, mode: 0o700 });
const timestamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const backupPath = join(backupDir, `duo-${timestamp}.db`);
const database = new DatabaseSync(DB_PATH, { readOnly: true });
database.exec("PRAGMA busy_timeout=5000");
database.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);
database.close();
await chmod(backupPath, 0o600);
console.log(`Backup written to ${backupPath}`);
