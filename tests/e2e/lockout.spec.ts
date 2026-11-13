import { execFileSync } from "node:child_process";
import { test, expect } from "./fixtures";
import { E2E } from "../../playwright.config";

function unlockSite(): void {
  execFileSync("node", ["scripts/unlock.mjs"], { env: { ...process.env, DUO_DATA_DIR: E2E.dataDir } });
}

test.describe("wrong password locks the site", () => {
  test.afterAll(unlockSite);

  test("a wrong password makes the site unavailable, but a logged-in session keeps working", async ({
    request,
    samuPage,
  }) => {
    const wrong = await request.post("/api/login", {
      headers: { "x-duo": "1" },
      data: { password: "definitely-not-it" },
    });
    expect(wrong.status()).toBe(403);
    expect(await wrong.json()).toEqual({ error: "locked" });

    // Logged-out visitors get nothing but the locked page, everywhere.
    for (const path of ["/login", "/", "/duo"]) {
      const page = await request.get(path, { maxRedirects: 0 });
      expect(page.status(), path).toBe(403);
      expect(await page.text()).toContain("This site is unavailable");
    }

    // Even the right password is refused while locked.
    const right = await request.post("/api/login", {
      headers: { "x-duo": "1" },
      data: { password: E2E.passwords.samu },
    });
    expect(right.status()).toBe(403);

    // Someone who was already inside is not kicked out by a stranger's guess.
    await samuPage.goto("/");
    await expect(samuPage).toHaveURL(/\/$/);
    await expect(samuPage.getByText("This site is unavailable")).toHaveCount(0);
  });

  test("the browser login form reloads into the locked page on a wrong password", async ({ page }) => {
    unlockSite();
    await page.goto("/login");
    await page.getByTestId("login-password").fill("wrong-again");
    await page.getByTestId("login-submit").click();
    await expect(page.getByText("This site is unavailable")).toBeVisible();
  });
});
