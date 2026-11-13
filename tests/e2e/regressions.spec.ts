import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";
import { TodayPage } from "./pages/TodayPage";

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

    await expect(today.task(added).or(samuPage.getByRole("checkbox", { name: `Mark "${added}" not done` }))).toBeVisible();
    await samuPage.waitForLoadState("networkidle");
    await expect(samuPage.getByRole("list").getByText(added)).toBeVisible();
  });
});
