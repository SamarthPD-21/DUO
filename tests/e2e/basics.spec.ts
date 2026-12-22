import { expect, test, uniqueTitle } from "./fixtures";

test("mobile layout has no sideways scroll and can add a task", async ({ page }) => {
  await page.goto("/");
  const title = uniqueTitle("Mobile task");
  await page.getByLabel("Add a task").fill(title);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("practice page shows stats and can log a problem", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Today’s solves" })).toBeVisible();
  await page.getByRole("button", { name: "Log problem" }).click();
  const title = uniqueTitle("Two Sum");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Platform").selectOption("leetcode");
  await page.getByRole("button", { name: "Save problem" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(title)).toBeVisible();
});

test("week page can add a note", async ({ page }) => {
  await page.goto("/week");
  await expect(page.getByRole("heading", { name: "Week" })).toBeVisible();
  const notes = page.locator("details", { hasText: "Shared notes" });
  await notes.locator("summary").click();
  await notes.getByRole("button", { name: "Add note" }).click();
  const title = uniqueTitle("Note");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Body").fill("Remember this.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(notes.getByText(title)).toBeVisible();
});

test("today flow: carry-over, add/edit/delete, intention, partner message, check-in, focus save", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Intention
  const mission = uniqueTitle("Mission");
  const dateOptions = page.locator("details", { hasText: "Date options" });
  await dateOptions.getByText("Date options").click();
  await dateOptions.getByRole("button", { name: "Set intention" }).click();
  await expect(dateOptions.getByRole("button", { name: "Set intention" })).toBeHidden();
  await page.getByRole("textbox", { name: "Intention" }).fill(mission);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(mission)).toBeVisible();

  // Add task
  const title = uniqueTitle("Task");
  await page.getByLabel("Add a task").fill(title);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const task = page.getByRole("checkbox", { name: `Mark ${title} as done` });
  await expect(task).toBeVisible();

  // Edit task
  await page.getByRole("button", { name: title, exact: false }).first().click();
  await page.getByLabel("Title").fill(`${title} edited`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("checkbox", { name: `Mark ${title} edited as done` })).toBeVisible();

  // Partner message
  await page.getByRole("button", { name: /^Chat/ }).click();
  await page.getByRole("textbox", { name: "Chat message" }).fill("Keep going.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Keep going.")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Back" }).click();

  // Check-in
  await dateOptions.getByText("Date options").click();
  await dateOptions.getByRole("button", { name: "Check in", exact: true }).click();
  await page.getByLabel("Energy (1-5)").fill("4");
  await page.getByLabel("Mood (1-5)").fill("4");
  await page.getByLabel("Study hours").fill("2");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await page.getByRole("main").getByRole("button", { name: "View check-in", exact: true }).click();
  await expect(page.getByLabel("Energy (1-5)")).toHaveValue("4");
  await expect(page.getByLabel("Mood (1-5)")).toHaveValue("4");
  await page.getByRole("dialog").getByLabel("Close").click();

  // Focus manual save
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const focusDialog = page.getByRole("dialog", { name: "Focus" });
  await focusDialog.getByText("Log manually").click();
  await focusDialog.locator("#manual-min").fill("25");
  await focusDialog.getByLabel("Note (optional)").fill("Deep work");
  await focusDialog.getByRole("button", { name: "Save manual focus" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const focusDialog2 = page.getByRole("dialog", { name: "Focus" });
  await focusDialog2.getByText("Saved sessions").click();
  await expect(focusDialog2.getByText("25 min · Deep work")).toBeVisible();
  await focusDialog2.getByLabel("Close").click();

  // Delete task
  await page
    .getByRole("button", { name: `${title} edited`, exact: false })
    .first()
    .click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByRole("checkbox", { name: `Mark ${title} edited as done` })).toHaveCount(0);
});
