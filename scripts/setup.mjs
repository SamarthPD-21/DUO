import { stdin, stdout } from "node:process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
async function hidden(prompt) {
  stdout.write(prompt);
  stdin.setRawMode?.(true);
  stdin.resume();
  let value = "";
  return new Promise((resolve, reject) => {
    const onData = (chunk) => {
      const key = chunk.toString();
      if (key === "\u0003") {
        cleanup();
        reject(new Error("Cancelled"));
        return;
      }
      if (key === "\r" || key === "\n") {
        cleanup();
        stdout.write("\n");
        resolve(value);
      } else if (key === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += key;
      }
    };
    function cleanup() {
      stdin.off("data", onData);
      if (stdin.isTTY) {
        stdin.setRawMode(false);
      }
      stdin.pause();
    }
    stdin.on("data", onData);
  });
}
async function ask(name) {
  for (;;) {
    const a = String(await hidden(`${name} password: `));
    const b = String(await hidden(`Confirm ${name} password: `));
    if (a.length < 6) {
      console.error("Password must be at least 6 characters.");
      continue;
    }
    if (a !== b) {
      console.error("Passwords did not match.");
      continue;
    }
    return a;
  }
}
try {
  const samu = process.env.DUO_SAMU_PASSWORD || await ask("Samu");
  const sansu = process.env.DUO_SANSU_PASSWORD || await ask("Sansu");
  if (samu.length < 6 || sansu.length < 6) {
    throw new Error("Passwords must be at least 6 characters.");
  }
  if (samu === sansu) {
    throw new Error("Samu and Sansu passwords must differ.");
  }
  const records = {};
  for (const [id, password] of [["samu", samu], ["sansu", sansu]]) {
    const salt = randomBytes(16);
    const hash = await scrypt(password, salt, 64, {
      N: 1 << 15,
      maxmem: 64 * 1024 * 1024,
    });
    records[id] = { salt: salt.toString("hex"), hash: hash.toString("hex") };
  }
  const dir = process.env.DUO_DATA_DIR || join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(dir, "auth.json"),
    JSON.stringify(records, null, 2) + "\n",
    { mode: 0o600 },
  );
  console.log(`Saved credentials to ${join(dir, "auth.json")}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
