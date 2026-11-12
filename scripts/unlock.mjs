import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const path = join(
  process.env.DUO_DATA_DIR || join(process.cwd(), "data"),
  "duo.db",
);
await mkdir(dirname(path), { recursive: true });
const db = new DatabaseSync(path);
db.exec(
  "CREATE TABLE IF NOT EXISTS lockouts(ip TEXT PRIMARY KEY,failed INTEGER NOT NULL,locked_until INTEGER NOT NULL DEFAULT 0); DELETE FROM lockouts;",
);
db.close();
console.log("Cleared DUO lockouts.");
