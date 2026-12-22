import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { UserId } from "../../shared/types";

/**
 * Each test worker runs its own copy of the app with its own database, so spec files can run side by side
 * without seeing each other's data. E2E_SLOT keeps whole runs apart when two happen at once.
 */
const slot = Number(process.env.E2E_SLOT ?? 0);
const worker = Number(process.env.TEST_PARALLEL_INDEX ?? 0);
const port = 3200 + slot * 10 + worker;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const DIST_DIR = slot ? `.next-e2e-${slot}` : ".next-e2e";

export const E2E = {
  root,
  baseURL: `http://localhost:${port}`,
  dataDir: path.join(root, ".e2e-data", `${slot}-${worker}`),
  passwords: { samu: "samu-e2e-password", sansu: "sansu-e2e-password" },
} as const;

export function storageStateFor(person: UserId): string {
  return path.join(E2E.dataDir, `${person}.json`);
}

async function untilReady() {
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      if ((await fetch(`${E2E.baseURL}/login`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`The test server did not start; see ${E2E.dataDir}/server.log`);
}

/** Creates a fresh planner and serves the test build on it. Returns how to stop it. */
export async function startServer(): Promise<() => Promise<void>> {
  rmSync(E2E.dataDir, { recursive: true, force: true });
  mkdirSync(E2E.dataDir, { recursive: true });
  const env = {
    ...process.env,
    NODE_ENV: "production" as const,
    DUO_DATA_DIR: E2E.dataDir,
    DUO_DIST_DIR: DIST_DIR,
    DUO_ORIGIN: E2E.baseURL,
    DUO_LOCK_MINUTES: "15",
    DUO_SAMU_PASSWORD: E2E.passwords.samu,
    DUO_SANSU_PASSWORD: E2E.passwords.sansu,
  };
  execFileSync(process.execPath, ["--import", "./scripts/ts-resolver.mjs", "scripts/setup.mjs"], {
    cwd: root,
    env,
  });
  const log = openSync(path.join(E2E.dataDir, "server.log"), "w");
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    cwd: root,
    env,
    stdio: ["ignore", log, log],
  });
  const closed = new Promise<void>((resolve) => server.once("close", () => resolve()));
  const stop = () => {
    server.kill("SIGTERM");
    return closed;
  };
  try {
    await untilReady();
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
