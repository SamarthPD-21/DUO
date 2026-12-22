import type { APIRequestContext, Page } from "@playwright/test";
import type { Agenda, Block, Contest, Goal, Note, ClassSlot, Week } from "../../shared/types";
import { E2E, test, expect, plusDays, todayInAppTz, uniqueTitle } from "./fixtures";

/** Writes from a test client must name the site's origin, like the browser does. */
const headers = { origin: E2E.baseURL };
const write = (data?: object) => ({ headers, data });
const signedOut = { storageState: { cookies: [], origins: [] } };
const today = todayInAppTz();
const mondayOf = (iso: string) => plusDays(iso, 1 - (new Date(`${iso}T12:00:00Z`).getUTCDay() || 7));
const at = (date: string, time: string) => Date.parse(`${date}T${time}:00+05:30`);
const block = (
  id: number,
  userId: Block["userId"],
  date: string,
  start: string,
  end: string,
  done = false,
): Block => ({
  id,
  userId,
  date,
  start,
  end,
  done,
  title: `Block ${id}`,
  kind: "focus",
  trackId: null,
  createdAt: 0,
});
const slot = (id: number, who: ClassSlot["who"], start: string, end: string, title: string): ClassSlot => ({
  id,
  who,
  start,
  end,
  title,
  weekday: 1,
  location: "",
  note: "",
  createdBy: "samu",
  createdAt: 0,
});
const contest = (startsAt: number): Contest => ({
  id: "cf-1141",
  platform: "codeforces",
  name: "Codeforces Round 1141",
  url: "https://codeforces.com",
  startsAt,
  durationS: 7200,
  going: ["samu", "sansu"],
});
/** Serves the real week with each day's plans replaced, so every count below is exact. */
async function planWeek(page: Page, plan: Record<number, Partial<Agenda>>) {
  await page.route("**/api/week?**", async (route) => {
    const response = await route.fetch();
    const week: Week = await response.json();
    week.days = week.days.map((d, i) => ({
      ...d,
      blocks: [],
      classes: [],
      deadlines: [],
      contests: [],
      goals: [],
      ...(plan[i] ?? {}),
    }));
    await route.fulfill({ response, json: week });
  });
}
const dayLabel = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
const dayButton = (page: Page, date: string) =>
  page.getByRole("button", { name: new RegExp(`^${dayLabel(date)},`) });

test("future week: marks, overnight contest, overlaps, full day and the study suggestion", async ({
  page,
}) => {
  const mon = mondayOf(plusDays(today, 14));
  const [tue, wed, thu] = [1, 2, 3].map((n) => plusDays(mon, n));
  await planWeek(page, {
    0: { contests: [contest(at(mon, "23:00"))] },
    1: {
      contests: [contest(at(mon, "23:00"))],
      classes: [
        slot(1, "both", "09:00", "10:00", "Algorithms lab B12"),
        slot(2, "samu", "11:00", "12:00", "Stats"),
      ],
      blocks: [block(901, "samu", tue, "10:00", "11:30")],
    },
    2: { blocks: [block(902, "sansu", wed, "09:00", "21:00")] },
  });
  await page.goto(`/week?date=${tue}`);
  await expect(page.getByText("Codeforces Round 1141 (continues)")).toBeVisible();
  for (const name of ["Previous week", "Next week"])
    await expect(page.getByRole("button", { name })).toBeVisible();
  await expect(dayButton(page, mon)).toHaveAccessibleName(/shared class or contest$/);
  await expect(dayButton(page, tue)).toHaveAccessibleName(/shared class or contest$/);
  await expect(dayButton(page, wed)).toHaveAccessibleName(/has plans$/);
  await expect(dayButton(page, thu)).toHaveAccessibleName(/nothing planned$/);
  await expect(page.getByText("Overlaps", { exact: false })).toHaveCount(2);
  await expect(page.getByText("Study together at 12:00?")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Week (so far|recap)$/ })).toHaveCount(0);

  await dayButton(page, wed).click();
  await expect(dayButton(page, wed)).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(new RegExp(`date=${wed}`));
  await expect(page.getByText(/^Study together at/)).toHaveCount(0);
  const filter = page.getByRole("group", { name: "Filter by person" });
  await filter.getByRole("button", { name: "You" }).click();
  await expect(dayButton(page, wed)).toHaveAccessibleName(/nothing planned$/);
  await dayButton(page, thu).click();
  await expect(filter.getByRole("button", { name: "You" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^Free on Thu/)).toBeVisible();
  await expect(page.getByText(/^Study together at/)).toHaveCount(0);
  await filter.getByRole("button", { name: "Both" }).click();
  const plan = page.getByRole("button", { name: "Plan it" });
  await expect(page.getByText("Study together at 09:00?")).toBeVisible();
  await plan.click();
  const sheet = page.getByRole("dialog", { name: "Add block" });
  await expect(sheet.getByLabel("Title")).toHaveValue("Study together");
  await expect(sheet.getByLabel("Start")).toHaveValue("09:00");
  await expect(sheet.getByLabel("End")).toHaveValue("09:30");
  await expect(sheet.getByText(/^Only on your calendar/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(plan).toBeFocused();
});

test("past week recap counts both people once, whatever the filter", async ({ page }) => {
  const mon = mondayOf(plusDays(today, -14));
  const sat = plusDays(mon, 5);
  const overnight = contest(at(sat, "23:00"));
  await planWeek(page, {
    0: { blocks: [block(911, "samu", mon, "09:00", "10:00", true)] },
    1: { blocks: [block(912, "sansu", plusDays(mon, 1), "09:00", "10:00", true)] },
    2: { blocks: [block(913, "samu", plusDays(mon, 2), "09:00", "10:00")] },
    5: { contests: [overnight] },
    6: { contests: [overnight] },
  });
  await page.goto(`/week?date=${mon}`);
  await page.getByRole("group", { name: "Filter by person" }).getByRole("button", { name: "You" }).click();
  const open = page.getByRole("button", { name: "Week recap" });
  await open.click();
  const recap = page.getByRole("dialog", { name: "Week recap" });
  await expect(recap.getByText("You finished 2 blocks between you.")).toHaveCount(1);
  await expect(recap.getByText("You planned 1 contest together.")).toHaveCount(1);
  await expect(page.getByText(/^Study together at/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});
/** A goal due tomorrow with one step, so it is its owner's nearest active goal. */
async function makeGoal(api: APIRequestContext, title: string, step: string): Promise<Goal> {
  const data = { title, description: "", trackId: null, targetDate: plusDays(today, 1), status: "active" };
  const goal: Goal = await (await api.post("/api/goals", write(data))).json();
  expect((await api.post(`/api/goals/${goal.id}/milestones`, write({ title: step }))).ok()).toBe(true);
  return (await (await api.get("/api/goals")).json()).find((g: Goal) => g.id === goal.id);
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`motion ${reducedMotion}`, () => {
    test.use({ reducedMotion });
    test("selecting a day moves the underline", async ({ page }) => {
      const mon = mondayOf(today);
      await page.goto(`/week?date=${mon}`);
      const thu = plusDays(mon, 3);
      const moved = await page.evaluate(async (date) => {
        const seen: string[] = [];
        const target = [...document.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")].find((b) =>
          b.getAttribute("aria-label")?.startsWith(date),
        );
        target?.click();
        const end = performance.now() + 300;
        while (performance.now() < end) {
          await new Promise(requestAnimationFrame);
          const el = document.querySelector<HTMLElement>('[data-testid="selected-day"]');
          if (el) seen.push(getComputedStyle(el).transform);
        }
        return seen.some((t) => t !== "none");
      }, dayLabel(thu));
      await expect(dayButton(page, thu).getByTestId("selected-day")).toHaveCount(1);
      expect(moved).toBe(reducedMotion === "no-preference");
    });
    test("owner-only steps, side-by-side glimpses and the last step", async ({
      samuPage,
      samuApi,
      sansuApi,
    }) => {
      const mine = await makeGoal(samuApi, uniqueTitle("GSoC goal"), "Run tests");
      const theirs = await makeGoal(sansuApi, uniqueTitle("LFX goal"), "Draft proposal");
      try {
        await samuPage.goto("/week");
        const goals = samuPage.locator("details", { hasText: "Goals" });
        await expect(goals.getByTestId("goal-glimpse-samu")).toContainText("Samu · Goal · Run tests · 0/1");
        await expect(goals.getByTestId("goal-glimpse-sansu")).toContainText(
          "Sansu · Goal · Draft proposal · 0/1",
        );
        const openGoal = async (title: string) => {
          await goals.locator("summary").click();
          await goals
            .getByRole("listitem")
            .filter({ hasText: title })
            .getByRole("button", { name: "Open" })
            .click();
        };
        await openGoal(theirs.title);
        const other = samuPage.getByRole("dialog", { name: "Goal" });
        await expect(other.getByRole("checkbox", { name: "Draft proposal" })).toBeDisabled();
        await expect(other.getByText("only the owner can change it")).toBeVisible();
        await samuPage.keyboard.press("Escape");
        const step = theirs.milestones[0].id;
        expect((await sansuApi.patch(`/api/milestones/${step}`, write({ done: true }))).ok()).toBe(true);
        await samuPage.reload();
        await openGoal(mine.title);
        const own = samuPage.getByRole("dialog", { name: "Goal" });
        const last = own.getByRole("checkbox", { name: "Run tests" });
        await last.click(); // shows as done once the server confirms it, not on the click itself
        await expect(last).toBeChecked();
        const status = own.getByRole("status");
        await expect(status).toContainText("1/1 done · All steps done");
        await expect(status.locator("svg")).toHaveCount(reducedMotion === "reduce" ? 0 : 1);
        await samuPage.keyboard.press("Escape");
        await expect(goals.getByText("Both featured goals have every step done")).toBeVisible();
      } finally {
        await samuApi.delete(`/api/goals/${mine.id}`, { headers });
        await sansuApi.delete(`/api/goals/${theirs.id}`, { headers });
      }
    });
    test("signed-out login fits the first screen with its drawing", async ({ browser }) => {
      const context = await browser.newContext({
        ...signedOut,
        reducedMotion,
        viewport: { width: 390, height: 664 },
      });
      const page = await context.newPage();
      await page.goto("/login");
      await expect(page.getByText("Your password opens your planner")).toBeVisible();
      await expect(page.locator('main svg[aria-hidden="true"][width="48"]')).toBeVisible();
      const warning = page.getByText("A mistake pauses new sign-ins for 15 minutes.");
      const show = page.getByRole("button", { name: "Show password" });
      const signIn = page.getByRole("button", { name: "Sign in" });
      for (const el of [page.getByLabel("Password", { exact: true }), show, warning, signIn]) {
        const box = await el.boundingBox();
        expect(box && box.y + box.height <= 664, "on the first screen").toBe(true);
      }
      await expect(page.getByText(/Samu|Sansu/)).toHaveCount(0);
      await context.close();
    });
  });
}

test("shared note preview and a stale save keep the draft", async ({ samuPage, samuApi, sansuApi }) => {
  const title = uniqueTitle("After finals");
  const note: Note = await (
    await samuApi.post("/api/notes", write({ title, body: "Trip", pinned: true }))
  ).json();
  try {
    await samuPage.goto("/week");
    const notes = samuPage.locator("details", { hasText: "Shared notes" });
    const preview = notes.getByTestId("pinned-note-preview");
    await expect(preview).toHaveText(`Pinned · ${title} · last edited by you`);
    await notes.locator("summary").click();
    await notes
      .getByRole("listitem")
      .filter({ hasText: title })
      .getByRole("button", { name: "Open" })
      .click();
    const sheet = samuPage.getByRole("dialog", { name: "Note", exact: true });
    const edit = write({ version: note.version, body: "Sansu edit" });
    expect((await sansuApi.patch(`/api/notes/${note.id}`, edit)).ok()).toBe(true);
    await sheet.getByLabel("Body").fill("Samu draft");
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet.getByRole("alert")).toContainText("Your draft is still here");
    await expect(sheet.getByLabel("Body")).toHaveValue("Samu draft");
    await samuPage.keyboard.press("Escape");
    await samuPage.reload();
    await expect(preview).toHaveText(`Pinned · ${title} · last edited by Sansu`);
  } finally {
    const current: Note[] = await (await samuApi.get("/api/notes")).json();
    const live = current.find((n) => n.id === note.id);
    if (live) await samuApi.delete(`/api/notes/${live.id}?version=${live.version}`, { headers });
  }
});

test.describe("desktop shell", () => {
  test.use({ viewport: { width: 1360, height: 900 } });
  test("login redirect, rail, tab art, account focus and a timer across navigation and reload", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/week");
    await page.evaluate(
      (date) =>
        sessionStorage.setItem(
          "duo.timer.v1",
          JSON.stringify({
            requestId: "e2e-shell-timer",
            owner: "samu",
            date,
            trackId: null,
            taskId: null,
            durationSec: 1500,
            remainingSec: 1200,
            running: false,
            startedAt: null,
          }),
        ),
      today,
    );
    await page.reload();
    await expect(page.getByRole("banner")).toBeHidden();
    const rail = page.locator("aside");
    for (const name of ["Today", "Practice", "Week"]) {
      await expect(
        rail.getByRole("link", { name, exact: true }).locator('svg[aria-hidden="true"]'),
      ).toHaveCount(1);
    }
    await expect(page.getByRole("timer")).toHaveText("20:00");
    await rail.getByRole("link", { name: "Practice", exact: true }).click();
    await expect(page).toHaveURL(/\/practice/);
    await expect(page.getByRole("timer")).toHaveText("20:00");
    await page.reload();
    await expect(page.getByRole("timer")).toHaveText("20:00");
    const account = rail.getByRole("button", { name: "Samu", exact: true });
    await account.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Account" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(account).toBeFocused();
  });
});
