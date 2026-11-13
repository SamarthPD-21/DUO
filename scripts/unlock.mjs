import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "../lib/server/config.mjs";
if (!existsSync(DB_PATH)) {
  throw new Error(`Database does not exist: ${DB_PATH}`);
}
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA busy_timeout=5000");
db.exec("DELETE FROM lockouts");
db.close();
console.log("Cleared DUO lockouts.");
