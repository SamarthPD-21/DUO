// Hidden password prompt shared by the setup and reset-password scripts.
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from "../lib/server/password-file.mjs";

const lineReader = stdin.isTTY
  ? null
  : createInterface({ input: stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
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

export async function ask(name) {
  for (;;) {
    const password = await readLine(`${name} password: `);
    const confirmation = await readLine(`Confirm ${name} password: `);
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      console.error(
        `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      );
      continue;
    }
    if (password !== confirmation) {
      console.error("Passwords did not match.");
      continue;
    }
    return password;
  }
}
