import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";
import { TodayPage } from "./pages/TodayPage";

test.describe("Day goals and mission", () => {
  test("a day goal counts toward my wall and my partner sees it", async ({ samuPage, sansuPage }) => {
    const samu = new TodayPage(samuPage);
    await samu.goto();
    const before = await samu.mine();

    const goal = uniqueTitle("Submit GSoC draft");
    await samu.addDayGoal(goal);
    await expect.poll(() => samu.mine()).toEqual({ done: before.done, total: before.total + 1 });

    await samu.dayGoal(goal).click();
    await expect(samu.dayGoal(goal)).toBeChecked();
    await expect.poll(() => samu.mine()).toEqual({ done: before.done + 1, total: before.total + 1 });

    const sansu = new TodayPage(sansuPage);
    await sansu.goto();
    const seen = await sansu.partner();
    expect(seen.done).toBeGreaterThanOrEqual(before.done + 1);
    expect(seen.total).toBeGreaterThanOrEqual(before.total + 1);
  });

  test("the mission is saved and shown to the partner", async ({ samuPage, sansuApi }) => {
    const today = new TodayPage(samuPage);
    await today.goto();
    const mission = uniqueTitle("Ship the LFX proposal");

    await samuPage.getByTestId("mission-edit").click();
    const saved = samuPage.waitForResponse((r) => r.url().endsWith("/api/day/mission") && r.request().method() === "PUT");
    await samuPage.getByTestId("mission-input").fill(mission);
    await samuPage.getByTestId("mission-input").press("Enter");
    expect((await saved).status()).toBe(200);
    await expect(samuPage.getByTestId("mission-edit")).toContainText(mission);

    const response = await sansuApi.get(`/api/day?date=${todayInAppTz()}`);
    const plans = (await response.json()) as { samu: { mission: string } };
    expect(plans.samu.mission).toBe(mission);
  });

  test("a partner cannot change my day goals", async ({ samuApi, sansuApi }) => {
    const created = await samuApi.post("/api/day-goals", { data: { date: todayInAppTz(), title: uniqueTitle("Mine") } });
    expect(created.status()).toBe(200);
    const { id } = (await created.json()) as { id: number };

    expect((await sansuApi.patch(`/api/day-goals/${id}`, { data: { done: true } })).status()).toBe(404);
    expect((await sansuApi.delete(`/api/day-goals/${id}`)).status()).toBe(404);
  });
});

test.describe("Finishing the day", () => {
  test("the last tick opens the Day won dialog, which hands focus back when closed", async ({
    samuApi,
    samuPage,
  }) => {
    // A day no other test touches, three days ahead, holding exactly one goal.
    const [year, month, day] = todayInAppTz().split("-").map(Number);
    const target = new Date(Date.UTC(year, month - 1, day + 3)).toISOString().slice(0, 10);
    const goal = uniqueTitle("Only goal");
    expect((await samuApi.post("/api/day-goals", { data: { date: target, title: goal } })).status()).toBe(200);

    const today = new TodayPage(samuPage);
    await today.goto();
    for (let i = 0; i < 3; i++) await samuPage.getByRole("button", { name: "Next day" }).click();
    await expect(today.dayGoal(goal)).toBeVisible();

    await today.dayGoal(goal).focus();
    await samuPage.keyboard.press("Space");

    const won = samuPage.getByRole("dialog", { name: "Day won." });
    await expect(won).toBeVisible();
    await expect(won.getByRole("button", { name: "Close" })).toBeFocused();

    await samuPage.keyboard.press("Escape");
    await expect(won).toBeHidden();
    await expect(today.dayGoal(goal)).toBeFocused();
    await expect(today.dayGoal(goal)).toBeChecked();
  });
});
