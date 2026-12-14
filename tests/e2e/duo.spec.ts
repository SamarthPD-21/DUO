import { test, expect, uniqueTitle } from "./fixtures";
import { E2E } from "../../playwright.config";

test.describe("Signing in", () => {
  test("each password opens the app as its owner", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    await page.getByTestId("login-password").fill(E2E.passwords.sansu);
    await page.getByTestId("login-submit").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/Sansu/).first()).toBeVisible();

    await page.getByTestId("account-menu").click();
    await page.getByRole("button", { name: /log ?out|sign ?out/i }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("Duo", () => {
  test("the team dashboard shows both people as one team", async ({ samuPage }) => {
    await samuPage.goto("/duo");
    await expect(samuPage.getByRole("heading", { level: 1 })).toHaveText("Us");
    // Both people show in the activity history, which is folded by default.
    await samuPage.getByText("Activity history").click();
    await expect(samuPage.getByText("Samu", { exact: true }).first()).toBeVisible();
    await expect(samuPage.getByText("Sansu", { exact: true }).first()).toBeVisible();
  });

  test("a cheer sent by one person reaches the other", async ({ samuPage, sansuPage }) => {
    const message = uniqueTitle("One more pomodoro, you've got this");

    await samuPage.goto("/duo");
    await samuPage.getByRole("button", { name: "Write your own" }).click();
    await samuPage.getByTestId("cheer-textarea").fill(message);
    const sent = samuPage.waitForResponse((r) => r.url().endsWith("/api/cheers") && r.request().method() === "POST");
    await samuPage.getByTestId("cheer-send").click();
    expect((await sent).status()).toBe(200);

    await sansuPage.goto("/");
    await sansuPage.getByTestId("cheer-bell").click();
    const dialog = sansuPage.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(message)).toBeVisible();

    await sansuPage.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(sansuPage.getByTestId("cheer-bell")).toBeFocused();
  });
});
