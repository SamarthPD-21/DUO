import { chmod } from "node:fs/promises";
import { DatabaseSync as SqliteDatabase } from "node:sqlite";
import { DB_PATH } from "../lib/server/config.mjs";
import { authFilePath, MIN_PASSWORD_LENGTH, savePasswords } from "../lib/server/password-file.mjs";
import { revokeSessions } from "../lib/server/session-utils.mjs";
import { ask } from "./password-prompt.mjs";

try {
  process.umask(0o077);
  const samu = process.env.DUO_SAMU_PASSWORD || await ask("Samu");
  const sansu = process.env.DUO_SANSU_PASSWORD || await ask("Sansu");
  if (samu.length < MIN_PASSWORD_LENGTH || sansu.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Passwords must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (samu === sansu) throw new Error("Samu and Sansu passwords must differ.");
  await savePasswords({ samu, sansu });
  try {
    const database = new SqliteDatabase(DB_PATH);
    database.exec("PRAGMA busy_timeout=5000");
    revokeSessions(database);
    database.close();
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("no such table: sessions")) throw error;
  }
  try { await chmod(DB_PATH, 0o600); } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
  }
  console.log(`Saved credentials to ${authFilePath()}; existing sessions were revoked.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Setup failed");
  process.exitCode = 1;
}
