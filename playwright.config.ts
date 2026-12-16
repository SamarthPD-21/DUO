import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3200);
const DATA_DIR = ".e2e-data";

export const E2E = {
  baseURL: `http://localhost:${PORT}`,
  dataDir: DATA_DIR,
  passwords: { samu: "samu-e2e-password", sansu: "sansu-e2e-password" },
} as const;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: E2E.baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "app",
      testIgnore: /auth\.(setup|spec)\.ts/,
      dependencies: ["setup"],
      // Planner specs start signed in as Samu; specs that need Sansu use the sansuPage fixture.
      use: { ...devices["Desktop Chrome"], storageState: "tests/e2e/.auth/samu.json" },
    },
    // Sign-in and lockout run signed out, and last: a wrong password pauses new sign-ins.
    {
      name: "auth",
      testMatch: /auth\.spec\.ts/,
      dependencies: ["app"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command:
      `rm -rf ${DATA_DIR} && rm -f .next/dev/lock && printf '%s\\n%s\\n%s\\n%s\\n' ${E2E.passwords.samu} ${E2E.passwords.samu} ` +
      `${E2E.passwords.sansu} ${E2E.passwords.sansu} | DUO_DATA_DIR=${DATA_DIR} node --import ./scripts/ts-resolver.mjs scripts/setup.mjs && DUO_DIST_DIR=.next-e2e npm run build && ` +
      `DUO_DIST_DIR=.next-e2e DUO_DATA_DIR=${DATA_DIR} DUO_ORIGIN=${E2E.baseURL} DUO_MAX_ATTEMPTS=10 DUO_LOCK_MINUTES=15 ` +
      `npx next start -p ${PORT}`,
    url: `${E2E.baseURL}/login`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      DUO_DATA_DIR: DATA_DIR,
      DUO_MAX_ATTEMPTS: "10",
      DUO_LOCK_MINUTES: "15",
      DUO_ORIGIN: E2E.baseURL,
    },
  },
});
