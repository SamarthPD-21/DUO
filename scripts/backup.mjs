import { chmod, mkdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

const dataDir = process.env.DUO_DATA_DIR || join(process.cwd(), "data");
const backupDir = join(dataDir, "backups");
await mkdir(backupDir, { recursive: true, mode: 0o700 });
const timestamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const backupPath = join(backupDir, `duo-${timestamp}.db`);
const databasePath = join(dataDir, "duo.db");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA busy_timeout=5000");
database.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);
database.close();
await chmod(backupPath, 0o600);
console.log(`Backup written to ${backupPath}`);
