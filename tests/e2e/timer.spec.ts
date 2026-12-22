import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

async function openFocus(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function tally(dialog: Locator): Promise<{ minutes: number; sessions: number }> {
  const text = (await dialog.locator("[data-focus-tally]").textContent()) ?? "";
  const match = /(\d+) min focused · (\d+) session/.exec(text);
  expect(match, `tally: ${text}`).not.toBeNull();
  return { minutes: Number(match?.[1]), sessions: Number(match?.[2]) };
}

async function confirmDiscard(page: Page) {
  await page
    .getByRole("dialog", { name: "Discard this timer?" })
    .getByRole("button", { name: "Discard timer" })
    .click();
}

async function startCountdown(dialog: Locator, minutes: string) {
  await dialog.getByRole("spinbutton", { name: "Minutes", exact: true }).fill(minutes);
  await dialog.getByRole("button", { name: "Start focus" }).click();
  await expect(dialog.getByText("Running")).toBeVisible();
}

/** Counts chime notes made through Web Audio, on the page's root element. */
async function countNotes(page: Page) {
  await page.addInitScript(() => {
    const make = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const root = document.documentElement;
      root.dataset.notes = String(Number(root.dataset.notes ?? "0") + 1);
      return make.call(this);
    };
  });
}

const notes = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.notes ?? "0"));

test.describe("focus timer", () => {
  test("a countdown runs down, chimes once, and saves through the usual flow", async ({ page }) => {
    await countNotes(page);
    await page.clock.install();
    await page.goto("/");
    const pageTitle = await page.title();
    let dialog = await openFocus(page);
    const before = await tally(dialog);
    await expect(dialog.getByRole("button", { name: "Countdown" })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "50 min" }).click();
    await expect(dialog.getByRole("spinbutton", { name: "Minutes", exact: true })).toHaveValue("50");
    await startCountdown(dialog, "1");
    await expect(dialog.locator("[data-timer-glow]")).toHaveCount(1);

    await page.clock.fastForward("01:05");
    await expect(dialog.getByText("Ready to save")).toBeVisible();
    await expect(dialog.getByRole("timer")).toHaveText("00:00");
    await expect(dialog.locator("[data-timer-glow]")).toHaveCount(0);
    await expect(page).toHaveTitle(pageTitle);
    await expect.poll(() => notes(page)).toBe(3);
    await page.clock.fastForward("00:10");
    expect(await notes(page)).toBe(3);

    await dialog.getByRole("button", { name: "Save minutes" }).click();
    await expect(dialog.getByRole("button", { name: "Start focus" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("timer")).toHaveCount(0);
    await dialog.getByLabel("Close").click();
    dialog = await openFocus(page);
    await expect.poll(async () => (await tally(dialog)).sessions).toBe(before.sessions + 1);
    expect((await tally(dialog)).minutes).toBe(before.minutes + 1);
  });

  test("a stopwatch counts up, fills its ring per lap and shows in the quick timer", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    const dialog = await openFocus(page);
    await dialog.getByRole("button", { name: "Stopwatch" }).click();
    await expect(dialog.getByRole("spinbutton", { name: "Minutes", exact: true })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Start stopwatch" }).click();
    await expect(dialog.getByText("Lap 1")).toBeVisible();

    await page.clock.fastForward("02:30");
    await expect(dialog.getByLabel(/^2 minutes \d+ seconds elapsed$/)).toBeVisible();
    await page.clock.fastForward("25:00");
    await expect(dialog.getByText("Lap 2")).toBeVisible();
    await dialog.getByLabel("Close").click();
    const main = page.getByRole("main");
    // On Today the quick timer in My list replaces the banner and names the lap.
    await expect(main.getByText(/^Stopwatch · lap 2 · Running$/)).toBeVisible();
    await expect(main.getByRole("timer")).toHaveText(/^27:3\d$/);
    await main.getByRole("button", { name: "Discard", exact: true }).click();
    await confirmDiscard(page);
    await expect(main.getByRole("timer")).toHaveCount(0);
  });

  test("a Pomodoro round saves itself, then offers a break that is never forced", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    const dialog = await openFocus(page);
    const before = await tally(dialog);
    await dialog.getByRole("button", { name: "Pomodoro" }).click();
    await dialog.getByRole("button", { name: "Start Pomodoro" }).click();
    await expect(dialog.getByText("Round 1 of 4")).toBeVisible();
    await expect(dialog.getByRole("timer")).toHaveText(/^2[45]:\d\d$/);

    await page.clock.fastForward("25:05");
    await expect(dialog.getByText("Round 1 done. A 5-minute break?")).toBeVisible();
    await expect.poll(async () => (await tally(dialog)).sessions).toBe(before.sessions + 1);
    // Nothing starts on its own.
    await page.clock.fastForward("01:00");
    await expect(dialog.getByRole("timer")).toHaveCount(0);

    await dialog.getByRole("button", { name: "Start break" }).click();
    await expect(dialog.getByText("Break", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save minutes" })).toHaveCount(0);
    await page.clock.fastForward("05:05");
    await expect(dialog.getByText("Break over. Round 2 when you’re ready.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Start round 2" })).toBeVisible();
    expect((await tally(dialog)).sessions).toBe(before.sessions + 1);

    await dialog.getByRole("button", { name: "End Pomodoro" }).click();
    await expect(dialog.getByRole("button", { name: "Start focus" })).toBeVisible();
  });

  test("Space pauses and resumes, but not while typing; the tab title follows", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    const pageTitle = await page.title();
    const dialog = await openFocus(page);
    await startCountdown(dialog, "25");
    await expect(page).toHaveTitle(/^2[45]:\d\d · DUO$/);
    await page.clock.fastForward("02:00");
    await expect(page).toHaveTitle(/^2[23]:\d\d · DUO$/);

    await page.keyboard.press("Space");
    await expect(dialog.getByText("Paused")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Resume" })).toBeVisible();
    await expect(page).toHaveTitle(pageTitle);
    await expect(dialog.locator("[data-timer-glow]")).toHaveCount(0);

    await page.keyboard.press("Space");
    await expect(dialog.getByText("Running")).toBeVisible();
    await expect(page).toHaveTitle(/ · DUO$/);

    await dialog.getByText("Log manually").click();
    await dialog.getByLabel("Note (optional)").focus();
    await page.keyboard.press("Space");
    await expect(dialog.getByText("Running")).toBeVisible();
    await expect(dialog.getByLabel("Note (optional)")).toHaveValue(" ");

    await dialog.getByRole("button", { name: "Discard", exact: true }).click();
    await confirmDiscard(page);
    await expect(page).toHaveTitle(pageTitle);
  });

  test("under reduced motion the ring is still and glowless; a muted chime stays muted", async ({ page }) => {
    await countNotes(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await page.goto("/");
    let dialog = await openFocus(page);
    const chime = dialog.getByRole("button", { name: "Chime" });
    await expect(chime).toHaveAttribute("aria-pressed", "true");
    await chime.click();
    await expect(chime).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    dialog = await openFocus(page);
    await expect(dialog.getByRole("button", { name: "Chime" })).toHaveAttribute("aria-pressed", "false");

    await startCountdown(dialog, "1");
    const ring = dialog.locator("[data-timer-ring]");
    await expect(ring).toHaveAttribute("data-reduced-motion", "true");
    await expect(ring).toHaveAttribute("data-timer-ring", "running");
    await expect(dialog.locator("[data-timer-glow]")).toHaveCount(0);
    await page.clock.fastForward("01:05");
    await expect(dialog.getByText("Ready to save")).toBeVisible();
    await expect(dialog.getByRole("timer")).toHaveText("00:00");
    expect(await notes(page)).toBe(0);

    await dialog.getByRole("button", { name: "Chime" }).click();
    await expect(dialog.getByRole("button", { name: "Chime" })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "Discard", exact: true }).click();
    await confirmDiscard(page);
    await expect(dialog.getByRole("button", { name: "Start focus" })).toBeVisible();
  });
});
