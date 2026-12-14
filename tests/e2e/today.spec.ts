import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";
import { TodayPage } from "./pages/TodayPage";
import type { FocusInput } from "../../lib/types";

test.describe("Today", () => {
  test("adding and completing a task lays a brick on my wall", async ({ samuPage }) => {
    const today = new TodayPage(samuPage);
    await today.goto();
    const before = await today.mine();

    const title = uniqueTitle("Write Kaggle EDA");
    await today.addTaskTitled(title);
    await expect.poll(() => today.mine()).toEqual({ done: before.done, total: before.total + 1 });

    await today.task(title).click();
    await expect(today.task(title)).toBeChecked();
    await expect.poll(() => today.mine()).toEqual({ done: before.done + 1, total: before.total + 1 });
  });

  test("a finished focus session is logged once, to the day it was started", async ({ samuPage }) => {
    await samuPage.clock.install();
    const today = new TodayPage(samuPage);
    await today.goto();

    const logged: FocusInput[] = [];
    samuPage.on("request", (request) => {
      if (request.url().endsWith("/api/focus") && request.method() === "POST") {
        logged.push(request.postDataJSON() as FocusInput);
      }
    });

    await today.openPane("Focus");
    await samuPage.getByRole("button", { name: /^25/ }).click();
    await today.focusStart.click();
    const saved = samuPage.waitForResponse((r) => r.url().endsWith("/api/focus") && r.request().method() === "POST");
    await samuPage.clock.fastForward("25:30");
    expect((await saved).status()).toBe(200);

    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ date: todayInAppTz(), minutes: 25 });
    await expect(today.focusStart).toBeVisible();
  });

  test("the evening check-in is saved and comes back after a reload", async ({ sansuPage }) => {
    const today = new TodayPage(sansuPage);
    await today.goto();

    await today.openPane("Evening");
    const wins = uniqueTitle("Finished the DBMS assignment");
    const more = sansuPage.getByRole("button", { name: "More", exact: true });
    await more.click();
    await sansuPage.getByLabel("Focused hours").fill("5.5");
    await sansuPage.getByLabel("Wins today").fill(wins);
    const saved = sansuPage.waitForResponse((r) => r.url().includes("/api/checkins/") && r.request().method() === "PUT");
    await today.checkinSave.click();
    expect((await saved).status()).toBe(200);

    await sansuPage.reload();
    await today.openPane("Evening");
    await expect(sansuPage.getByLabel("Wins today")).toHaveValue(wins);
    await expect(sansuPage.getByLabel("Focused hours")).toHaveValue("5.5");
  });
});
