import { readFileSync } from "node:fs";
import type { BrowserContext, Page } from "@playwright/test";
import { E2E, test, expect, plusDays, todayInAppTz, storageStateFor, uniqueTitle } from "./fixtures";

const MANUAL_KEY = "duo.focus.manual.v1";
const write = { headers: { origin: E2E.baseURL } };

async function startTimer(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus" });
  await dialog.getByRole("spinbutton", { name: "Minutes", exact: true }).fill("25");
  await dialog.getByRole("button", { name: "Start focus" }).click();
  await expect(dialog.getByText("Running")).toBeVisible();
  return dialog;
}

/** Leaves an unsaved manual focus entry with a private note in this tab. */
async function leaveUnsavedEntry(page: Page, note: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus" });
  await dialog.getByText("Log manually").click();
  await dialog.locator("#manual-min").fill("15");
  await dialog.getByLabel("Note (optional)").fill(note);
  await page.route("**/api/focus", (route) => route.abort());
  await dialog.getByRole("button", { name: "Save manual focus" }).click();
  await expect(dialog.getByText(/is not saved yet/)).toBeVisible();
  await page.unroute("**/api/focus");
  expect(await page.evaluate((k) => sessionStorage.getItem(k), MANUAL_KEY)).toContain(note);
  await dialog.getByLabel("Close").click();
}

async function expectCleanManualForm(page: Page, note: string) {
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus" });
  await dialog.getByText("Log manually").click();
  await expect(dialog.getByRole("button", { name: "Save manual focus" })).toBeVisible();
  await expect(dialog.getByText(note)).toHaveCount(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), MANUAL_KEY)).toBeNull();
}

test("discarding from the timer banner asks first", async ({ page }) => {
  const dialog = await startTimer(page);
  await dialog.getByLabel("Close").click();
  const main = page.getByRole("main");
  await expect(main.getByRole("timer")).toBeVisible();

  await main.getByRole("button", { name: "Discard", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Discard this timer?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(main.getByRole("timer")).toBeVisible();

  await main.getByRole("button", { name: "Discard", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Discard this timer?" })
    .getByRole("button", { name: "Discard timer" })
    .click();
  await expect(main.getByRole("timer")).toHaveCount(0);
});

test("a timer the browser cannot store says it will not survive a reload", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === window.sessionStorage && key.startsWith("duo."))
        throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  const dialog = await startTimer(page);
  const warning = "This browser isn’t keeping the timer, so it will be lost if the page reloads.";
  await expect(dialog.getByText(warning)).toBeVisible();
});

test("a check-in save sends only the changed fields and keeps reflections as written", async ({
  page,
  samuApi,
}) => {
  const date = plusDays(todayInAppTz(), -6);
  const wins = "  first line\n    indented second  ";
  const seeded = await samuApi.put(`/api/checkins/${date}`, {
    ...write,
    data: { energy: 2, mood: 2, hours: 1, wins, blockers: "old", tomorrow: "" },
  });
  expect(seeded.ok()).toBe(true);

  await page.goto(`/?date=${date}`);
  await page.getByRole("main").getByRole("button", { name: "View check-in", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Check-in" });
  await expect(sheet.getByLabel("Wins")).toHaveValue(wins);
  await sheet.getByLabel("Study hours").fill("3");

  // Another device changes a different field while this sheet is open.
  const other = await samuApi.patch(`/api/checkins/${date}`, { ...write, data: { blockers: "  newer  " } });
  expect(other.ok()).toBe(true);

  const sent = page.waitForRequest(
    (r) => r.url().endsWith(`/api/checkins/${date}`) && r.method() === "PATCH",
  );
  await sheet.getByRole("button", { name: "Save check-in" }).click();
  expect((await sent).postDataJSON()).toEqual({ hours: 3 });
  await expect(sheet).toHaveCount(0);
  const day = await (await samuApi.get(`/api/day?date=${date}`)).json();
  expect(day.checkin).toEqual({ energy: 2, mood: 2, hours: 3, wins, blockers: "  newer  ", tomorrow: "" });
});

test("a sheet cannot be closed while its save is in flight", async ({ page }) => {
  await page.goto("/week");
  let release = () => {};
  const gate = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/api/blocks", async (route) => {
    await gate;
    await route.continue();
  });
  await page.getByRole("button", { name: "Add block" }).click();
  const sheet = page.getByRole("dialog", { name: "Add block" });
  await sheet.getByLabel("Title").fill(uniqueTitle("Slow block"));
  // A date outside the shown week keeps this block out of other specs' agendas.
  await sheet.getByLabel("Date", { exact: true }).fill(plusDays(todayInAppTz(), 60));
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("button", { name: "Saving…" })).toBeVisible();
  await expect(sheet.getByLabel("Close")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  release();
  await expect(sheet).toHaveCount(0);
});

test("another person signing in elsewhere resets this tab and drops the unsaved entry", async ({ page }) => {
  const note = uniqueTitle("Private note");
  await leaveUnsavedEntry(page, note);
  const sansu: { cookies: Parameters<BrowserContext["addCookies"]>[0] } = JSON.parse(
    readFileSync(storageStateFor("sansu"), "utf8"),
  );
  await page.context().addCookies(sansu.cookies);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator("aside").getByRole("button", { name: "Sansu", exact: true })).toBeVisible();
  await expectCleanManualForm(page, note);
});

test("signing in as someone else in the same tab never shows the unsaved entry", async ({ page }) => {
  const note = uniqueTitle("Private note");
  await leaveUnsavedEntry(page, note);
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Password", { exact: true }).fill(E2E.passwords.sansu);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("aside").getByRole("button", { name: "Sansu", exact: true })).toBeVisible();
  await expectCleanManualForm(page, note);
});

test("a focus save refused for a different stored entry keeps the entry and offers a new save", async ({
  page,
  samuApi,
}) => {
  const note = uniqueTitle("Conflict note");
  const today = todayInAppTz();
  await page.goto("/");
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Focus" });
  await dialog.getByText("Log manually").click();
  await dialog.locator("#manual-min").fill("20");
  await dialog.getByLabel("Note (optional)").fill(note);
  const stored = {
    id: 1,
    userId: "samu",
    trackId: null,
    taskId: null,
    date: today,
    minutes: 99,
    note: "someone else",
    createdAt: 0,
  };
  await page.route("**/api/focus", (route) =>
    route.fulfill({ status: 409, json: { error: "conflict", focus: stored } }),
  );
  await dialog.getByRole("button", { name: "Save manual focus" }).click();
  await expect(dialog.getByText(/A different focus entry was already saved/)).toBeVisible();
  await expect(dialog.getByText(new RegExp(`20 min · ${note}`))).toBeVisible();
  await page.unroute("**/api/focus");

  const sent = page.waitForRequest((r) => r.url().endsWith("/api/focus") && r.method() === "POST");
  await dialog.getByRole("button", { name: "Save as new entry" }).click();
  expect(Object.keys((await sent).postDataJSON()).sort()).toEqual([
    "date",
    "minutes",
    "note",
    "requestId",
    "taskId",
    "trackId",
  ]);
  await expect(dialog).toHaveCount(0);
  const day = await (await samuApi.get(`/api/day?date=${today}`)).json();
  expect(day.focus.filter((f: { note: string }) => f.note === note)).toHaveLength(1);
});

test("every request names the signed-in person, from page load to settings saves", async ({ page }) => {
  const sent: { url: string; owner: string | undefined }[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/"))
      sent.push({ url: r.url(), owner: r.headers()["x-duo-owner"] });
  });
  for (const path of ["/", "/week", "/practice"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
  }

  // Saving practice settings goes through the same request path, then puts the target back.
  const saveTarget = async (next: (before: string) => string) => {
    await page.getByRole("button", { name: "Handles and target" }).click();
    const settings = page.getByRole("dialog", { name: "Handles and target" });
    const field = settings.getByLabel("Daily target");
    const before = await field.inputValue();
    await field.fill(next(before));
    const saved = page.waitForRequest((r) => r.url().endsWith("/api/handles") && r.method() === "PUT");
    await settings.getByRole("button", { name: "Save" }).click();
    await saved;
    await expect(page.getByRole("dialog")).toHaveCount(0);
    return before;
  };
  const original = await saveTarget((before) => (before === "7" ? "6" : "7"));
  await saveTarget(() => original);

  expect(sent.some((r) => r.url.endsWith("/api/handles"))).toBe(true);
  expect(sent.filter((r) => r.owner !== "samu")).toEqual([]);
});
