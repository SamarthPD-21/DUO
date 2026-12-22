import type { Locator } from "@playwright/test";
import { test, expect, uniqueTitle, todayInAppTz, plusDays } from "./fixtures";

/** Seconds left on the focus countdown, read from its accessible label. */
async function remainingSeconds(scope: Locator): Promise<number> {
  const label = await scope.getByLabel(/^\d+ minutes \d+ seconds remaining$/).getAttribute("aria-label");
  const match = /^(\d+) minutes (\d+) seconds remaining$/.exec(label ?? "");
  expect(match, `countdown label: ${label}`).not.toBeNull();
  return Number(match?.[1]) * 60 + Number(match?.[2]);
}

test.describe("v5 flows", () => {
  test("two people see progress, cheer, and acknowledge", async ({ samuPage, sansuPage }) => {
    const title = uniqueTitle("Shared task");
    await samuPage.goto("/");
    await samuPage.getByLabel("Add a task").fill(title);
    await samuPage.getByRole("button", { name: "Add", exact: true }).click();
    const box = samuPage.getByRole("checkbox", { name: `Mark ${title} as done` });
    await expect(box).toBeVisible();
    await box.click();

    await expect(samuPage.getByText("Task done.")).toBeVisible();
    await expect(samuPage.getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(samuPage.getByRole("checkbox", { name: `Mark ${title} as done` })).toHaveCount(0);
    await samuPage.getByText(/^Done \(\d+\)$/).click();
    await expect(samuPage.getByRole("checkbox", { name: `Mark ${title} as not done` })).toBeChecked();

    await sansuPage.goto("/");
    await sansuPage.getByRole("button", { name: "Samu’s day" }).click();
    const dialog = sansuPage.getByRole("dialog", { name: /Samu today/ });
    await expect(dialog.getByText(title)).toBeVisible();
    await expect(dialog.getByText("Tasks done")).toBeVisible();
    await dialog.getByLabel("Close").click();
    await sansuPage.getByRole("button", { name: /^Chat/ }).click();
    const chat = sansuPage.getByRole("dialog", { name: "Chat with Samu" });
    const msg = uniqueTitle("Hi");
    await chat.getByRole("textbox", { name: "Chat message" }).fill(msg);
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByText(msg)).toBeVisible();
    await chat.getByRole("button", { name: "Back" }).click();

    await samuPage.goto("/");
    await expect(samuPage.getByLabel(/unread messages/)).toBeVisible();
    await samuPage.getByRole("button", { name: /^Chat/ }).click();
    const samuDialog = samuPage.getByRole("dialog", { name: "Chat with Sansu" });
    await expect(samuDialog.getByText(msg)).toBeVisible();
    // Messages are marked seen only once displayed: bring every message (including
    // older unread ones left by other specs) into view before closing.
    const messages = samuDialog.locator("[data-cheer-id]");
    await expect(messages.last()).toContainText(msg);
    for (const item of await messages.all()) {
      await item.scrollIntoViewIfNeeded();
      // Let the visibility observer see this position before moving on.
      await item.evaluate(
        () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
    }
    await samuPage.waitForLoadState("networkidle");
    await samuDialog.getByRole("button", { name: "Back" }).click();
    await expect(async () => {
      await samuPage.reload();
      await expect(samuPage.getByLabel(/unread messages/)).toHaveCount(0, { timeout: 2_000 });
    }).toPass({ timeout: 15_000 });
  });

  test("task pin and move keeps destination and source clear", async ({ page }) => {
    const today = todayInAppTz();
    const yesterday = plusDays(today, -1);
    const tomorrow = plusDays(today, 1);
    const title = uniqueTitle("Move me");

    await page.goto(`/?date=${yesterday}`);
    await page.getByLabel("Add a task").fill(title);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("button", { name: title }).first()).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("button", { name: `From yesterday` })).toBeVisible();
    await page.getByRole("button", { name: /From yesterday/ }).click();
    const carry = page.getByRole("dialog", { name: "From yesterday" });
    await carry.getByLabel(title).check();
    await carry.getByRole("button", { name: "Move to today" }).click();
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeVisible();

    await page.getByRole("button", { name: title }).first().click();
    const details = page.getByRole("dialog", { name: "Task details" });
    await details.getByLabel("Pin as first").check();
    await details.getByLabel("Date", { exact: true }).fill(tomorrow);
    await details.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toHaveCount(0);
    await page.goto(`/?date=${tomorrow}`);
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeVisible();
    await expect(page.getByText("First").first()).toBeVisible();
    await page.goto(`/?date=${yesterday}`);
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toHaveCount(0);
  });

  test("focus timer resumes its countdown after reload", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    await page.getByRole("button", { name: "Focus", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Focus" });
    await dialog.getByRole("spinbutton", { name: "Minutes", exact: true }).fill("25");
    await dialog.getByRole("button", { name: "Start focus" }).click();
    await expect(dialog.getByText("Running")).toBeVisible();

    await page.clock.fastForward("05:00");
    const before = await remainingSeconds(dialog);
    expect(before).toBeLessThanOrEqual(20 * 60);
    expect(before).toBeGreaterThanOrEqual(20 * 60 - 5);

    await page.reload();
    await page.getByRole("button", { name: "Focus", exact: true }).click();
    const dialog2 = page.getByRole("dialog", { name: "Focus" });
    await expect(dialog2.getByText("Running")).toBeVisible();
    const after = await remainingSeconds(dialog2);
    expect(after).toBeLessThanOrEqual(before);
    expect(before - after).toBeLessThanOrEqual(15);
    await expect(dialog2.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(dialog2.getByRole("button", { name: "Save minutes" })).toBeVisible();
  });

  test("practice settings and manual log", async ({ page }) => {
    await page.goto("/practice");
    await page.getByRole("button", { name: "Handles and target" }).click();
    const settings = page.getByRole("dialog", { name: "Handles and target" });
    await settings.getByLabel("Daily target").fill("4");
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/of 4 solved/)).toBeVisible();

    const title = uniqueTitle("Logged problem");
    await page.getByRole("button", { name: "Log problem" }).click();
    const log = page.getByRole("dialog", { name: "Log problem" });
    await log.getByLabel("Title").fill(title);
    await log.getByLabel("Platform").selectOption("leetcode");
    await log.getByLabel("Difficulty").selectOption("easy");
    await log.getByRole("button", { name: "Save problem" }).click();
    await expect(page.getByText(title)).toBeVisible();
  });

  test("week block class deadline goal note", async ({ page }) => {
    await page.goto("/week");
    await expect(page.getByRole("heading", { name: "Week" })).toBeVisible();

    await page.getByRole("button", { name: "Add block" }).click();
    const block = page.getByRole("dialog", { name: "Add block" });
    const blockTitle = uniqueTitle("Block");
    await block.getByLabel("Title").fill(blockTitle);
    await block.getByRole("button", { name: "Save" }).click();
    const agenda = page.locator("section").filter({ has: page.getByRole("button", { name: "Add block" }) });
    const blockCheckbox = page.getByRole("checkbox", { name: `Mark ${blockTitle} as done` });
    const blockRow = agenda.getByRole("listitem").filter({ has: blockCheckbox });
    await expect(blockRow).toHaveCount(1);
    await expect(blockRow.locator("p", { hasText: blockTitle })).toBeVisible();

    const classes = page.locator("details", { hasText: "Classes" });
    await classes.locator("summary").click();
    await classes.getByRole("button", { name: "Add class" }).click();
    const cls = page.getByRole("dialog", { name: "Add class" });
    await cls.getByLabel("Title").fill(uniqueTitle("Class"));
    await cls.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const deadlines = page.locator("details", { hasText: "Deadlines" });
    await deadlines.locator("summary").click();
    await deadlines.getByRole("button", { name: "Add deadline" }).click();
    const dl = page.getByRole("dialog", { name: "Add deadline" });
    const dlTitle = uniqueTitle("Deadline");
    await dl.getByLabel("Title").fill(dlTitle);
    await dl.getByLabel("Date", { exact: true }).fill(todayInAppTz());
    await dl.getByLabel("Estimated date").check();
    await dl.getByRole("button", { name: "Save" }).click();
    const dlListRow = deadlines.getByRole("listitem").filter({ hasText: dlTitle });
    await expect(dlListRow).toHaveCount(1);
    await expect(dlListRow.getByText(`${dlTitle} (estimated)`)).toBeVisible();
    await expect(deadlines.locator("summary")).toContainText(`Next deadline · ${dlTitle} today`);
    const dlRow = agenda.getByRole("listitem").filter({ hasText: dlTitle });
    await expect(dlRow).toHaveCount(1);
    await expect(dlRow.locator("p", { hasText: `${dlTitle} (estimated)` })).toBeVisible();
    await expect(dlRow.getByText(/· Deadline$/)).toBeVisible();

    const goals = page.locator("details", { hasText: "Goals" });
    await goals.locator("summary").click();
    await goals.getByRole("button", { name: "Add goal" }).click();
    const goal = page.getByRole("dialog", { name: "Add goal" });
    const goalTitle = uniqueTitle("Goal");
    await goal.getByLabel("Title").fill(goalTitle);
    await goal.getByRole("button", { name: "Save" }).click();
    await expect(goals.getByText(goalTitle)).toBeVisible();

    const notes = page.locator("details", { hasText: "Shared notes" });
    await notes.locator("summary").click();
    await notes.getByRole("button", { name: "Add note" }).click();
    const note = page.getByRole("dialog", { name: "Add note" });
    const noteTitle = uniqueTitle("Note");
    await note.getByLabel("Title").fill(noteTitle);
    await note.getByLabel("Body").fill("Hello");
    await note.getByRole("button", { name: "Save" }).click();
    await expect(notes.getByText(noteTitle)).toBeVisible();
  });
});
