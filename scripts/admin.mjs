import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { DB_PATH } from "../lib/server/config.mjs";
import { hashPassword } from "../lib/server/password-file.mjs";

export function existing() {
  const db = new DatabaseSync(pathToFileURL(DB_PATH).href + "?mode=rw");
  db.exec("PRAGMA busy_timeout=5000");
  return db;
}
export async function credential(value) {
  if (value.length < 10 || value.length > 1024) throw new Error("Password length must be 10 to 1024");
  const record = await hashPassword(value);
  return { salt: Buffer.from(record.salt, "hex"), hash: Buffer.from(record.hash, "hex") };
}
export function snapshot(db) {
  const rows = db.prepare("SELECT id,salt,hash,revision FROM people ORDER BY id").all();
  if (rows.length !== 2) throw new Error("Setup required");
  return rows;
}
export function replace(db, before, records) {
  db.exec("BEGIN IMMEDIATE");
  try {
    if (before && snapshot(db).some((r, i) => r.revision !== before[i].revision))
      throw new Error("Credentials changed, retry");
    for (const [id, { salt, hash }] of Object.entries(records)) {
      db.prepare("UPDATE people SET salt=?,hash=?,revision=revision+1 WHERE id=?").run(salt, hash, id);
      db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
    }
    db.exec("DELETE FROM lockouts; DELETE FROM meta WHERE key IN ('login:lease','login:failures')");
    if (before) db.exec("DELETE FROM meta WHERE key LIKE 'password:failed:%'");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
