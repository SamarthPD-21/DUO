import { test, expect } from "./fixtures";
import { E2E } from "../../playwright.config";

async function loginStatus(baseURL: string, password: string, playwright: import("@playwright/test").PlaywrightWorkerArgs["playwright"]) {
  const context = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "x-duo": "1" } });
  const response = await context.post("/api/login", { data: { password } });
  const status = response.status();
  await context.dispose();
  return status;
}

test.describe("changing a password", () => {
  test("Samu changes his password in the app, and other devices are signed out", async ({
    samuPage,
    playwright,
  }) => {
    const next = "samu-changed-password";

    // A second device signed in as Samu.
    const other = await playwright.request.newContext({ baseURL: E2E.baseURL, extraHTTPHeaders: { "x-duo": "1" } });
    expect((await other.post("/api/login", { data: { password: E2E.passwords.samu } })).status()).toBe(200);
    expect((await other.get("/api/me")).status()).toBe(200);

    await samuPage.goto("/");
    await samuPage.getByTestId("account-menu").click();
    await samuPage.getByTestId("change-password").click();
    const sheet = samuPage.getByRole("dialog", { name: "Change password" });
    await sheet.getByLabel("Current password").fill(E2E.passwords.samu);
    await sheet.getByLabel("New password", { exact: true }).fill(next);
    await sheet.getByLabel("New password again").fill(next);
    const saved = samuPage.waitForResponse((r) => r.url().endsWith("/api/password"));
    await sheet.getByTestId("password-save").click();
    expect((await saved).status()).toBe(200);
    await expect(sheet).toBeHidden();

    // This browser stays signed in; the other device does not.
    expect((await samuPage.request.get("/api/me")).status()).toBe(200);
    expect((await other.get("/api/me")).status()).toBe(401);
    await other.dispose();

    expect(await loginStatus(E2E.baseURL, next, playwright)).toBe(200);

    // Put the original back so the rest of the suite keeps working.
    const restored = await samuPage.request.put("/api/password", {
      data: { current: next, next: E2E.passwords.samu },
      headers: { "x-duo": "1" },
    });
    expect(restored.status()).toBe(200);
  });

  test("a wrong current password, or the partner's password, is refused", async ({ samuApi }) => {
    const wrong = await samuApi.put("/api/password", { data: { current: "not-my-password", next: "whatever-new-pass" } });
    expect(wrong.status()).toBe(403);

    const partners = await samuApi.put("/api/password", {
      data: { current: E2E.passwords.samu, next: E2E.passwords.sansu },
    });
    expect(partners.status()).toBe(400);
    expect(((await partners.json()) as { error: string }).error).not.toMatch(/sansu/i);
  });

  test("repeated attempts are slowed down", async ({ sansuApi }) => {
    let last = 0;
    for (let i = 0; i < 6; i++) {
      last = (await sansuApi.put("/api/password", { data: { current: "guess-number-" + i, next: "another-new-pass" } }))
        .status();
    }
    expect(last).toBe(429);
  });
});
