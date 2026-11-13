import { stdin, stdout } from "node:process";
import { chmod, mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { DatabaseSync as SqliteDatabase } from "node:sqlite";
import { promisify } from "node:util";
import { SCRYPT_PARAMS } from "../lib/server/scrypt-params.mjs";
import { DATA_DIR, DB_PATH } from "../lib/server/config.mjs";
import { revokeSessions } from "../lib/server/session-utils.mjs";

const scrypt = promisify(scryptCallback);
const lineReader = stdin.isTTY ? null : createInterface({ input: stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
async function readLine(prompt) {
  stdout.write(prompt);
  if (!stdin.isTTY) {
    const line = await lineReader.next();
    if (line.done) throw new Error("Expected password input on stdin.");
    return line.value;
  }
  stdin.setRawMode(true);
  stdin.resume();
  let value = "";
  return new Promise((resolve, reject) => {
    const onData = (chunk) => {
      for (const character of String(chunk)) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Cancelled"));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (character === "\u007f") value = value.slice(0, -1);
        else value += character;
      }
    };
    function cleanup() {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    }
    stdin.on("data", onData);
  });
}

async function ask(name) {
  for (;;) {
    const password = await readLine(`${name} password: `);
    const confirmation = await readLine(`Confirm ${name} password: `);
    if (password.length < 10) {
      console.error("Password must be at least 10 characters.");
      continue;
    }
    if (password !== confirmation) {
      console.error("Passwords did not match.");
      continue;
    }
    return password;
  }
}

try {
  process.umask(0o077);
  const samu = process.env.DUO_SAMU_PASSWORD || await ask("Samu");
  const sansu = process.env.DUO_SANSU_PASSWORD || await ask("Sansu");
  if (samu.length < 10 || sansu.length < 10) throw new Error("Passwords must be at least 10 characters.");
  if (samu === sansu) throw new Error("Samu and Sansu passwords must differ.");
  const records = {};
  for (const [id, password] of [["samu", samu], ["sansu", sansu]]) {
    const salt = randomBytes(16);
    const hash = await scrypt(password, salt, SCRYPT_PARAMS.keyLength, SCRYPT_PARAMS);
    records[id] = { salt: salt.toString("hex"), hash: hash.toString("hex") };
  }
  const dataDir = DATA_DIR;
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  await chmod(dataDir, 0o700);
  const authPath = join(dataDir, "auth.json");
  const temporaryAuthPath = `${authPath}.tmp`;
  await writeFile(temporaryAuthPath, `${JSON.stringify(records, null, 2)}\n`, { mode: 0o600 });
  await rename(temporaryAuthPath, authPath);
  await chmod(authPath, 0o600);
  try {
    const database = new SqliteDatabase(DB_PATH);
    database.exec("PRAGMA busy_timeout=5000");
    revokeSessions(database);
    database.close();
    await chmod(DB_PATH, 0o600);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("no such table: sessions")) throw error;
  }
  try { await chmod(DB_PATH, 0o600); } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
  }
  console.log(`Saved credentials to ${authPath}; existing sessions were revoked.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Setup failed");
  process.exitCode = 1;
}
