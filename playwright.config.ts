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
  // The suite shares one database and a site-wide lockout, so specs run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: E2E.baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "app",
      testIgnore: /(lockout|mobile|password)\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile",
      testMatch: /mobile\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Pixel 7"] },
    },
    // Changing a password signs that person out of their other sessions, so it runs after the main suites.
    {
      name: "password",
      testMatch: /password\.spec\.ts/,
      dependencies: ["app", "mobile"],
      use: { ...devices["Desktop Chrome"] },
    },
    // Locks the whole site for logged-out visitors, so it runs after everything else.
    {
      name: "lockout",
      testMatch: /lockout\.spec\.ts/,
      dependencies: ["password"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // Passwords go through the real setup script (hashed into auth.json), like a real install.
    command:
      `rm -rf ${DATA_DIR} && printf '%s\\n%s\\n%s\\n%s\\n' ${E2E.passwords.samu} ${E2E.passwords.samu} ` +
      `${E2E.passwords.sansu} ${E2E.passwords.sansu} | node scripts/setup.mjs && npm run build && ` +
      `npx next start -p ${PORT}`,
    url: `${E2E.baseURL}/login`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      DUO_DATA_DIR: DATA_DIR,
      DUO_MAX_ATTEMPTS: "1",
      DUO_LOCK_MINUTES: "15",
    },
  },
});
