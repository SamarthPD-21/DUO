import { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, openSync, closeSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

export function temp() {
  const path = mkdtempSync(join(tmpdir(), "duo-unit-"));
  after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
export const dir = temp();
export const path = join(dir, "planner.db");
process.env.DUO_DATA_DIR = dir;
process.env.DUO_TZ = "Asia/Kolkata";
Object.assign(process.env, { NODE_ENV: "test" });
for (const key of [
  "DUO_SAMU_PASSWORD",
  "DUO_SANSU_PASSWORD",
  "DUO_ORIGIN",
  "DUO_CONFIRM_REPLACE_CREDENTIALS",
])
  delete process.env[key];
export const origin = "http://localhost:3000";
export const a = " samu secret  ";
export const b = "sansu secret";
export const twice = (password: string) => password + "\n" + password + "\n";
export function cli(
  name: string,
  input = "",
  args: string[] = [],
  cwd = dir,
  extra: Record<string, string> = {},
) {
  const file = "scripts/" + name + (name === "check-dsa" ? ".ts" : ".mjs");
  // Use an ordinary pipe for stdin and files for output on hosts without local socket pairs.
  const io = mkdtempSync(join(dir, "io-"));
  try {
    writeFileSync(join(io, "input"), input, { mode: 0o600 });
    const output = openSync(join(io, "output"), "w");
    const errors = openSync(join(io, "errors"), "w");
    try {
      const run = spawnSync(
        "sh",
        [
          "-c",
          'cat "$0" | "$@"',
          join(io, "input"),
          process.execPath,
          "--import",
          "./scripts/ts-resolver.mjs",
          file,
          ...args,
        ],
        {
          env: { ...process.env, DUO_DATA_DIR: cwd, ...extra },
          stdio: ["ignore", output, errors],
          timeout: 20000,
        },
      );
      if (run.error) throw run.error;
      return {
        status: run.status,
        stdout: readFileSync(join(io, "output"), "utf8"),
        stderr: readFileSync(join(io, "errors"), "utf8"),
      };
    } finally {
      closeSync(output);
      closeSync(errors);
    }
  } finally {
    rmSync(io, { recursive: true, force: true });
  }
}
export function setup() {
  const run = cli("setup", twice(a) + twice(b));
  assert.equal(run.status, 0, run.stderr);
}
export function request(path: string, method = "GET", cookie = "", payload?: unknown) {
  const headers = {
    "x-duo": "1",
    origin,
    "sec-fetch-site": "same-origin",
    "sec-fetch-mode": "cors",
    "content-type": "application/json",
    cookie,
  };
  return new Request(origin + "/api/" + path, {
    method,
    headers,
    body: payload instanceof Uint8Array ? Buffer.from(payload) : JSON.stringify(payload),
  });
}
/** What Next passes to a route whose address has no parameters. */
export const noParams = { params: Promise.resolve({}) };
export async function call(path: string, method = "GET", cookie = "", payload?: unknown, status = 200) {
  const parts = path.split("?")[0].split("/");
  const param = parts[0] === "checkins" || parts[0] === "intentions" ? "date" : "id";
  const value = parts[1];
  if (value) parts[1] = "[" + param + "]";
  const handlers = await import("../../app/api/" + parts.join("/") + "/route.ts");
  const response: Response = await handlers[method](request(path, method, cookie, payload), {
    params: Promise.resolve({ [param]: value }),
  });
  const data = await response.json();
  assert.equal(response.status, status, path + " " + JSON.stringify(data));
  return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
export async function login(password: string) {
  const r = await call("login", "POST", "", { password });
  assert.ok(r.cookie.startsWith("duo_session="));
  return r.cookie;
}
