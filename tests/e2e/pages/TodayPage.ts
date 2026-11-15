import { expect, type Locator, type Page } from "@playwright/test";

export interface Progress {
  done: number;
  total: number;
}

async function readProgress(locator: Locator): Promise<Progress> {
  const [done, total] = await Promise.all([locator.getAttribute("data-done"), locator.getAttribute("data-total")]);
  return { done: Number(done), total: Number(total) };
}

export class TodayPage {
  readonly taskTitle: Locator;
  readonly addTask: Locator;
  readonly myProgress: Locator;
  readonly partnerStrip: Locator;
  readonly dayGoalInput: Locator;
  readonly focusStart: Locator;
  readonly focusFinish: Locator;
  readonly checkinSave: Locator;

  constructor(readonly page: Page) {
    this.taskTitle = page.getByTestId("add-task-title");
    this.addTask = page.getByTestId("add-task-submit");
    this.myProgress = page.getByTestId("my-progress");
    this.partnerStrip = page.getByTestId("partner-strip");
    this.dayGoalInput = page.getByTestId("day-goal-input");
    this.focusStart = page.getByTestId("focus-start");
    this.focusFinish = page.getByTestId("focus-finish");
    this.checkinSave = page.getByTestId("checkin-save");
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await expect(this.taskTitle).toBeVisible();
    await expect(this.myProgress).toHaveAttribute("data-ready", "true");
  }

  /** On phones the Focus and Evening sections sit behind tabs. */
  async openPane(name: "Plan" | "Focus" | "Evening"): Promise<void> {
    const tab = this.page.getByRole("tab", { name });
    if (await tab.isVisible()) await tab.click();
  }

  /** Checkboxes are named by their visible title; ticked or not is their checked state. */
  task(title: string): Locator {
    return this.page.getByTestId("task-toggle").and(this.page.getByRole("checkbox", { name: title, exact: true }));
  }

  dayGoal(title: string): Locator {
    return this.page.getByTestId("day-goal-toggle").and(this.page.getByRole("checkbox", { name: title, exact: true }));
  }

  async addTaskTitled(title: string): Promise<void> {
    await this.taskTitle.fill(title);
    const created = this.page.waitForResponse((r) => r.url().endsWith("/api/tasks") && r.request().method() === "POST");
    await this.addTask.click();
    expect((await created).status()).toBe(200);
    await expect(this.task(title)).toBeVisible();
  }

  async addDayGoal(title: string): Promise<void> {
    await this.dayGoalInput.fill(title);
    const created = this.page.waitForResponse(
      (r) => r.url().endsWith("/api/day-goals") && r.request().method() === "POST",
    );
    await this.dayGoalInput.press("Enter");
    expect((await created).status()).toBe(200);
    await expect(this.dayGoal(title)).toBeVisible();
  }

  mine(): Promise<Progress> {
    return readProgress(this.myProgress);
  }

  partner(): Promise<Progress> {
    return readProgress(this.partnerStrip);
  }
}
