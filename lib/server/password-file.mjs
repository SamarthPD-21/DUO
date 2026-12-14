// Reads and writes data/auth.json (scrypt hashes only). Shared by the app and the command-line scripts.
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { DATA_DIR } from "./config.mjs";
import { SCRYPT_PARAMS } from "./scrypt-params.mjs";

const scrypt = promisify(scryptCallback);
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 1024;

export function authFilePath() {
  return join(DATA_DIR, "auth.json");
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, SCRYPT_PARAMS.keyLength, SCRYPT_PARAMS);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

async function readRecords() {
  try {
    return JSON.parse(await readFile(authFilePath(), "utf8"));
  } catch (error) {
    if (error && error.code === "ENOENT") return {};
    throw error;
  }
}

/** Replaces the given people's hashes, keeping everyone else's. Writes atomically with owner-only permissions. */
export async function savePasswords(passwords) {
  const records = await readRecords();
  for (const [user, password] of Object.entries(passwords)) records[user] = await hashPassword(password);
  await mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  const path = authFilePath();
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(records, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, path);
  await chmod(path, 0o600);
}
