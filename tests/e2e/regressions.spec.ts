import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";
import { TodayPage } from "./pages/TodayPage";
import { E2E } from "../../playwright.config";

// Bugs found in review. Each test reproduces the original failure.
test.describe("regressions", () => {
  test("a failing mark-as-seen does not retry in a loop", async ({ samuApi, sansuPage }) => {
    expect((await samuApi.post("/api/cheers", { data: { message: uniqueTitle("Keep going") } })).status()).toBe(200);

    let seenCalls = 0;
    await sansuPage.route("**/api/cheers/*/seen", (route) => {
      seenCalls += 1;
      return route.fulfill({ status: 500, json: { error: "boom" } });
    });

    await sansuPage.goto("/");
    await sansuPage.getByTestId("cheer-bell").click();
    await expect(sansuPage.getByRole("dialog")).toBeVisible();
    // Give a runaway loop time to show itself.
    await sansuPage.waitForTimeout(2_000);
    expect(seenCalls).toBeLessThanOrEqual(5);
  });

  test("a focus session that ends while signed out is saved after signing back in", async ({
    samuApi,
    samuPage,
  }) => {
    const focusMinutes = async () => {
      const response = await samuApi.get(`/api/focus?date=${todayInAppTz()}`);
      const sessions = (await response.json()) as Array<{ minutes: number }>;
      return sessions.reduce((sum, session) => sum + session.minutes, 0);
    };
    const before = await focusMinutes();

    await samuPage.clock.install();
    const today = new TodayPage(samuPage);
    await today.goto();
    await today.openPane("Focus");
    await samuPage.getByRole("button", { name: /^25/ }).click();
    await today.focusStart.click();

    // The session cookie disappears mid-session (expired, or signed out elsewhere).
    await samuPage.context().clearCookies();
    await samuPage.clock.fastForward("25:30");
    await expect(samuPage).toHaveURL(/\/login$/);

    await samuPage.getByTestId("login-password").fill(E2E.passwords.samu);
    await samuPage.getByTestId("login-submit").click();
    await expect(samuPage).toHaveURL(/\/$/);

    await expect.poll(focusMinutes).toBe(before + 25);
  });

  test("Escape closes an open dialog first and keeps the Undo toast", async ({ samuApi, samuPage }) => {
    const title = uniqueTitle("Task to delete");
    expect((await samuApi.post("/api/tasks", { data: { date: todayInAppTz(), title } })).status()).toBe(200);

    const today = new TodayPage(samuPage);
    await today.goto();
    await samuPage.getByRole("button", { name: `Edit "${title}"`, exact: true }).click();
    const editSheet = samuPage.getByRole("dialog", { name: "Edit task" });
    await editSheet.getByRole("button", { name: `Delete "${title}"`, exact: true }).click();
    const undo = samuPage.getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();

    await samuPage.getByTestId("cheer-bell").click();
    const dialog = samuPage.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await samuPage.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(undo).toBeVisible();
  });

  test("a task added just before ticking another one stays in the list", async ({ samuApi, samuPage }) => {
    const existing = uniqueTitle("Existing task");
    expect((await samuApi.post("/api/tasks", { data: { date: todayInAppTz(), title: existing } })).status()).toBe(200);

    const today = new TodayPage(samuPage);
    await today.goto();
    await expect(today.task(existing)).toBeVisible();

    // Hold the list reload that follows the add, so the tick lands while it is in flight.
    let releaseReload: () => void = () => {};
    const reloadHeld = new Promise<void>((resolve) => (releaseReload = resolve));
    let held = false;
    await samuPage.route("**/api/tasks?date=*", async (route) => {
      if (!held) {
        held = true;
        await reloadHeld;
      }
      await route.continue();
    });

    const added = uniqueTitle("Brand new task");
    await today.taskTitle.fill(added);
    await today.addTask.click();
    await today.task(existing).click();
    releaseReload();

    await expect(today.task(added)).toBeVisible();
    await samuPage.waitForLoadState("networkidle");
    await expect(samuPage.getByRole("list").getByText(added)).toBeVisible();
  });
});
