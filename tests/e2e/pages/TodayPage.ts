import { expect, type Locator, type Page } from "@playwright/test";

export class TodayPage {
  readonly taskTitle: Locator;
  readonly addTask: Locator;
  readonly teamToday: Locator;
  readonly focusStart: Locator;
  readonly focusFinish: Locator;
  readonly checkinSave: Locator;

  constructor(readonly page: Page) {
    this.taskTitle = page.getByTestId("add-task-title");
    this.addTask = page.getByTestId("add-task-submit");
    this.teamToday = page.getByTestId("team-today");
    this.focusStart = page.getByTestId("focus-start");
    this.focusFinish = page.getByTestId("focus-finish");
    this.checkinSave = page.getByTestId("checkin-save");
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await expect(this.taskTitle).toBeVisible();
  }

  task(title: string): Locator {
    return this.page.getByRole("checkbox", { name: `Mark "${title}" done` });
  }

  async addTaskTitled(title: string): Promise<void> {
    await this.taskTitle.fill(title);
    const created = this.page.waitForResponse((r) => r.url().endsWith("/api/tasks") && r.request().method() === "POST");
    await this.addTask.click();
    expect((await created).status()).toBe(200);
    await expect(this.task(title)).toBeVisible();
  }

  /** "N of M tasks done today." from the team banner. */
  async teamTasks(): Promise<{ done: number; total: number }> {
    const text = (await this.teamToday.textContent()) ?? "";
    const match = /(\d+) of (\d+) tasks done today/.exec(text);
    if (!match) throw new Error(`Unexpected team banner text: ${text}`);
    return { done: Number(match[1]), total: Number(match[2]) };
  }
}
