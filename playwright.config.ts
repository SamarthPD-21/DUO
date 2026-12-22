import { defineConfig, devices } from "@playwright/test";

const slot = process.env.E2E_SLOT ? `-${process.env.E2E_SLOT}` : "";

export default defineConfig({
  testDir: "./tests/e2e",
  // Spec files run side by side; the tests inside one share a planner and run in order.
  workers: Number(process.env.E2E_WORKERS ?? 4),
  globalSetup: "./tests/e2e/build.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: `test-results${slot}`,
  reporter: [["list"], ["html", { outputFolder: `playwright-report${slot}`, open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: "app", testIgnore: "auth.spec.ts" },
    // A wrong password pauses sign-ins, so these get a planner to themselves.
    { name: "auth", testMatch: "auth.spec.ts" },
  ],
});
