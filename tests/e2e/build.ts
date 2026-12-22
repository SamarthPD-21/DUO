import { execFileSync } from "node:child_process";
import { DIST_DIR, E2E } from "./server";

/** Builds the app once for every worker. E2E_SKIP_BUILD=1 reuses the last test build. */
export default function build() {
  if (process.env.E2E_SKIP_BUILD) return;
  execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
    cwd: E2E.root,
    env: { ...process.env, NODE_ENV: "production", DUO_DIST_DIR: DIST_DIR },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
