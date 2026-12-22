import type { Locator, Page } from "@playwright/test";
import { test, expect, uniqueTitle, todayInAppTz } from "./fixtures";

async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/**
 * Presses Tab (or Shift+Tab when the target comes before the focused element) until the target
 * holds focus, failing if it never does. Moving toward the target, rather than always forward,
 * keeps the number of presses independent of how much content the page holds.
 */
async function tabTo(page: Page, target: Locator, maxPresses = 8) {
  for (let i = 0; i < maxPresses; i++) {
    const direction = await target.evaluate((el) => {
      const active = document.activeElement;
      if (el === active) return 0;
      if (!active || active === document.body) return 1;
      return active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1;
    });
    if (direction === 0) break;
    await page.keyboard.press(direction > 0 ? "Tab" : "Shift+Tab");
  }
  await expect(target).toBeFocused();
}

test.describe("390px flows", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("today: add and complete a task without sideways scroll", async ({ page }) => {
    await page.goto("/");
    const title = uniqueTitle("Phone task");
    await page.getByLabel("Add a task").fill(title);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("checkbox", { name: `Mark ${title} as done` }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toHaveCount(0);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1);
  });

  test("practice: log a problem without sideways scroll", async ({ page }) => {
    await page.goto("/practice");
    const title = uniqueTitle("Phone problem");
    await page.getByRole("button", { name: "Log problem" }).click();
    const log = page.getByRole("dialog", { name: "Log problem" });
    await log.getByLabel("Title").fill(title);
    await log.getByRole("button", { name: "Save problem" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(title)).toBeVisible();
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1);
  });

  test("week: add a block without sideways scroll", async ({ page }) => {
    await page.goto("/week");
    const title = uniqueTitle("Phone block");
    await page.getByRole("button", { name: "Add block" }).click();
    const sheet = page.getByRole("dialog", { name: "Add block" });
    await sheet.getByLabel("Title").fill(title);
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeVisible();
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1);
  });
});

test("note save conflict keeps the draft and offers the current version", async ({ samuPage, sansuPage }) => {
  const title = uniqueTitle("Shared plan");
  const notesOf = (page: Page) => page.locator("details", { hasText: "Shared notes" });

  await samuPage.goto("/week");
  await notesOf(samuPage).locator("summary").click();
  await notesOf(samuPage).getByRole("button", { name: "Add note" }).click();
  const add = samuPage.getByRole("dialog", { name: "Add note" });
  await add.getByLabel("Title").fill(title);
  await add.getByLabel("Body").fill("First version");
  await add.getByRole("button", { name: "Save" }).click();
  const samuRow = notesOf(samuPage).getByRole("listitem").filter({ hasText: title });
  await expect(samuRow).toHaveCount(1);

  await samuRow.getByRole("button", { name: "Open" }).click();
  const samuSheet = samuPage.getByRole("dialog", { name: "Note", exact: true });
  await expect(samuSheet.getByLabel("Body")).toHaveValue("First version");

  await sansuPage.goto("/week");
  await notesOf(sansuPage).locator("summary").click();
  const sansuRow = notesOf(sansuPage).getByRole("listitem").filter({ hasText: title });
  await sansuRow.getByRole("button", { name: "Open" }).click();
  const sansuSheet = sansuPage.getByRole("dialog", { name: "Note", exact: true });
  await sansuSheet.getByLabel("Body").fill("Sansu version");
  await sansuSheet.getByRole("button", { name: "Save" }).click();
  await expect(sansuPage.getByRole("dialog")).toHaveCount(0);

  await samuSheet.getByLabel("Body").fill("Samu draft");
  await samuSheet.getByRole("button", { name: "Save" }).click();
  await expect(samuSheet.getByRole("alert")).toContainText("Your draft is still here");
  await expect(samuSheet.getByLabel("Body")).toHaveValue("Samu draft");
  await expect(samuSheet.getByText("Updated by Sansu")).toBeVisible();
  await expect(samuSheet.getByText("Sansu version")).toBeVisible();

  await samuSheet.getByRole("button", { name: "Save as new note" }).click();
  await expect(samuPage.getByRole("dialog")).toHaveCount(0);
  await expect(samuRow).toHaveCount(2);
});

test("keyboard alone moves across the three tabs", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  const stops = [
    { name: "Practice", url: /\/practice/, heading: "Practice" },
    { name: "Week", url: /\/week/, heading: "Week" },
  ];
  for (const stop of stops) {
    const link = nav.getByRole("link", { name: stop.name, exact: true });
    await tabTo(page, link);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(stop.url);
    await expect(page.getByRole("heading", { level: 1, name: stop.heading })).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
  }
  const today = nav.getByRole("link", { name: "Today", exact: true });
  await tabTo(page, today);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  await expect(today).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "My list" })).toBeVisible();
});

test("evening check-in shortcut shows after 18:00 and not at 10:00", async ({ sansuPage, sansuApi }) => {
  const today = todayInAppTz();
  const day = await sansuApi.get(`/api/day?date=${today}`);
  expect(day.ok()).toBe(true);
  expect((await day.json()).checkin).toBeNull();

  const main = sansuPage.getByRole("main");
  const shortcut = main.getByRole("button", { name: "Check in", exact: true });
  const anyCheckin = main.getByRole("button", { name: /check[- ]in/i });

  await sansuPage.clock.setFixedTime(new Date(`${today}T10:00:00+05:30`));
  const morningLoad = sansuPage.waitForResponse((r) => r.url().includes("/api/day?"));
  await sansuPage.goto("/");
  await morningLoad;
  await expect(main.getByRole("heading", { name: "My list" })).toBeVisible();
  await expect(anyCheckin).toHaveCount(0);

  await sansuPage.clock.setFixedTime(new Date(`${today}T19:00:00+05:30`));
  await sansuPage.reload();
  await expect(shortcut).toBeVisible();
  await shortcut.click();
  await expect(sansuPage.getByRole("dialog")).toContainText("Energy (1-5)");
});
