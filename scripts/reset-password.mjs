// Sets a new password for one person (for when it is forgotten). Run on the machine that hosts the app:
//   npm run reset-password samu      or      npm run reset-password sansu
import { readFile } from "node:fs/promises";
import { scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { DatabaseSync as SqliteDatabase } from "node:sqlite";
import { DB_PATH } from "../lib/server/config.mjs";
import { authFilePath, savePasswords } from "../lib/server/password-file.mjs";
import { SCRYPT_PARAMS } from "../lib/server/scrypt-params.mjs";
import { ask } from "./password-prompt.mjs";

const scrypt = promisify(scryptCallback);
const NAMES = { samu: "Samu", sansu: "Sansu" };

async function matchesStored(record, password) {
  if (!record) return false;
  const salt = Buffer.from(record.salt, "hex");
  const stored = Buffer.from(record.hash, "hex");
  const candidate = await scrypt(password, salt, stored.length, SCRYPT_PARAMS);
  return timingSafeEqual(candidate, stored);
}

try {
  process.umask(0o077);
  const user = (process.argv[2] ?? "").toLowerCase();
  if (!(user in NAMES)) throw new Error("Say whose password to reset: npm run reset-password samu (or sansu)");
  if (process.env.DUO_SAMU_PASSWORD || process.env.DUO_SANSU_PASSWORD) {
    throw new Error("Passwords come from DUO_SAMU_PASSWORD / DUO_SANSU_PASSWORD here; change those instead.");
  }
  let records = {};
  try { records = JSON.parse(await readFile(authFilePath(), "utf8")); } catch (error) {
    if (!error || error.code !== "ENOENT") throw error;
  }
  const password = await ask(NAMES[user]);
  const partner = user === "samu" ? "sansu" : "samu";
  if (await matchesStored(records[partner], password)) {
    throw new Error("That password can't be used. Pick a different one.");
  }
  await savePasswords({ [user]: password });
  try {
    const database = new SqliteDatabase(DB_PATH);
    database.exec("PRAGMA busy_timeout=5000");
    database.prepare("DELETE FROM sessions WHERE user_id=?").run(user);
    database.close();
  } catch (error) {
    if (!(error instanceof Error) || !/no such table|unable to open/.test(error.message)) throw error;
  }
  console.log(`${NAMES[user]}'s password was reset and ${NAMES[user]} was signed out everywhere.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Reset failed");
  process.exitCode = 1;
}
