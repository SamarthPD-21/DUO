import type { APIRequestContext, Browser, Page } from "@playwright/test";
import type { Day, Task, UserId } from "../../shared/types";
import { E2E, test, expect, plusDays, storageStateFor, todayInAppTz, uniqueTitle } from "./fixtures";

const write = { headers: { origin: E2E.baseURL } };
const MEET = "You both did it today.";
const fail = { status: 503, json: { error: "unavailable" } };

async function addTask(api: APIRequestContext, date: string, title: string, pinned = false): Promise<Task> {
  const data = { date, title, trackId: null, estMinutes: 25, priority: 2, pinned };
  const res = await api.post("/api/tasks", { ...write, data });
  expect(res.ok()).toBe(true);
  return (await res.json()) as Task;
}
async function tick(api: APIRequestContext, id: number) {
  expect((await api.patch(`/api/tasks/${id}`, { ...write, data: { done: true } })).ok()).toBe(true);
}
/** Empties one person's list for a date. */
async function clearList(api: APIRequestContext, date: string) {
  const day = (await (await api.get(`/api/day?date=${date}`)).json()) as Day;
  for (const t of day.members[day.me.id].tasks)
    expect((await api.delete(`/api/tasks/${t.id}`, write)).ok()).toBe(true);
}
/** Makes sure today's date strokes already exist, so a later tick lays a brick instead of drawing ink. */
async function settleInk(api: APIRequestContext, date: string) {
  const t = await addTask(api, date, uniqueTitle("Ink seed"));
  await tick(api, t.id);
  expect((await api.delete(`/api/tasks/${t.id}`, write)).ok()).toBe(true);
}
async function openAs(browser: Browser, who: UserId, reduced: boolean): Promise<Page> {
  const reducedMotion = reduced ? "reduce" : "no-preference";
  return (await browser.newContext({ storageState: storageStateFor(who), reducedMotion })).newPage();
}

/** Counts distinct per-frame transforms of `sel` for three seconds into html[data-frames]. */
const watchFrames = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const seen = new Set<string>();
    const end = performance.now() + 3000;
    const step = () => {
      const el = document.querySelector(s);
      if (el) seen.add(getComputedStyle(el).transform);
      document.documentElement.dataset.frames = String(seen.size);
      if (performance.now() < end) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, sel);
const distinctFrames = (page: Page) =>
  page.evaluate(() => Number(document.documentElement.dataset.frames ?? 0));
const wall = (page: Page) => page.getByTestId("today-wall");
const row = (page: Page, who: UserId) => page.getByTestId(`wall-row-${who}`);
const box = (page: Page, title: string) => page.getByRole("checkbox", { name: `Mark ${title} as done` });

test.describe("the wall counts", () => {
  test("empty, one and eleven tasks, from both sides", async ({ page, samuApi, sansuApi, sansuPage }) => {
    const date = plusDays(todayInAppTz(), -40);
    await clearList(samuApi, date);
    await clearList(sansuApi, date);
    await page.goto(`/?date=${date}`);
    await page.getByRole("button", { name: "What’s first?" }).click();
    await expect(page.getByLabel("Add a task")).toBeFocused();

    await addTask(samuApi, date, uniqueTitle("Only one"));
    await page.reload();
    await expect(row(page, "sansu")).toContainText("List open");
    await expect(row(page, "sansu")).not.toContainText("0/0");
    const many: Task[] = [];
    for (let i = 0; i < 11; i++) many.push(await addTask(sansuApi, date, uniqueTitle(`Brick ${i}`), i === 0));
    for (const t of many.slice(0, 4)) await tick(sansuApi, t.id);
    await page.reload();
    await expect(row(page, "samu")).toContainText("0/1 tasks");
    await expect(row(page, "samu").locator("[data-brick]")).toHaveCount(1);
    await expect(row(page, "sansu")).toContainText("4/11 tasks");
    await expect(row(page, "sansu").locator("[data-brick]")).toHaveCount(10);
    await expect(row(page, "sansu").locator('[data-brick="filled"]')).toHaveCount(3);
    await expect(row(page, "sansu").locator('[data-brick="partial"]')).toHaveCount(1);
    await expect(row(page, "sansu")).toContainText("Sansu: 4 of 11 tasks done.");
    await expect(wall(page)).toContainText("current target");

    // Reversed identities: Sansu first, Samu inset below.
    await sansuPage.goto(`/?date=${date}`);
    const first = sansuPage.locator('[data-testid^="wall-row-"]').first();
    await expect(first).toHaveAttribute("data-testid", "wall-row-sansu");
    await expect(row(sansuPage, "sansu")).toContainText("You");
    await expect(row(sansuPage, "samu")).toContainText("Samu");

    // A finished past day shows counts only.
    for (const t of many.slice(4)) await tick(sansuApi, t.id);
    await sansuPage.reload();
    await expect(row(sansuPage, "sansu")).toContainText("11/11 tasks");
    await expect(wall(sansuPage)).not.toContainText("Day won");
  });
});

for (const reduced of [false, true]) {
  test.describe(reduced ? "today moments, reduced motion" : "today moments", () => {
    test("brick, failed tick, undo, day won and meet halfway", async ({ browser, samuApi, sansuApi }) => {
      const today = todayInAppTz();
      await clearList(samuApi, today);
      await clearList(sansuApi, today);
      await settleInk(samuApi, today);
      await settleInk(sansuApi, today);
      const [a, b, sansuOpen] = [uniqueTitle("Wall A"), uniqueTitle("Wall B"), uniqueTitle("Sansu last")];
      await addTask(samuApi, today, a, true);
      await addTask(samuApi, today, b);
      await tick(sansuApi, (await addTask(sansuApi, today, uniqueTitle("Sansu first"))).id);
      await addTask(sansuApi, today, sansuOpen);

      const samu = await openAs(browser, "samu", reduced);
      await samu.goto("/");
      await expect(row(samu, "samu")).toContainText("0/2 tasks");
      await expect(row(samu, "sansu")).toContainText("1/2 tasks");
      // Lay a brick, while the task field keeps working.
      if (!reduced) await watchFrames(samu, "[data-dropping]");
      await box(samu, a).click();
      const c = uniqueTitle("Mid flight");
      await samu.getByLabel("Add a task").fill(c);
      await samu.getByRole("button", { name: "Add", exact: true }).click();
      await expect(box(samu, c)).toBeVisible();
      await expect(samu.getByRole("button", { name: "Undo" })).toBeVisible();
      await expect(row(samu, "samu")).toContainText("1/3 tasks");
      if (reduced) await expect(samu.locator("[data-dropping]")).toHaveCount(0);
      else await expect.poll(() => distinctFrames(samu)).toBeGreaterThan(1);

      // Undo restores progress at once, and a re-tick counts again.
      await samu.getByRole("button", { name: "Undo" }).click();
      await expect(row(samu, "samu")).toContainText("0/3 tasks");
      await box(samu, a).click();
      await expect(row(samu, "samu")).toContainText("1/3 tasks");

      // A failed tick changes nothing.
      await samu.route("**/api/tasks/*", (r) =>
        r.request().method() === "PATCH" ? r.fulfill(fail) : r.fallback(),
      );
      await box(samu, b).click();
      await expect(samu.getByRole("main").getByRole("alert")).toContainText("Couldn’t save");
      await expect(row(samu, "samu")).toContainText("1/3 tasks");
      await expect(wall(samu)).toHaveAttribute("data-moment", "none");
      await samu.unrouteAll();

      // Day won on the final personal tick.
      await box(samu, b).click();
      await expect(row(samu, "samu")).toContainText("2/3 tasks");
      await box(samu, c).click();
      await expect(row(samu, "samu")).toContainText("3/3");
      await expect(row(samu, "samu")).toContainText("Day won");
      await expect(samu.locator('[data-stamp="settling"]')).toHaveCount(reduced ? 0 : 1);
      await expect(wall(samu).getByTestId("wall-heart")).toHaveCount(0);

      // Sansu finishes: meet halfway outranks her own Day won stamp.
      const sansu = await openAs(browser, "sansu", reduced);
      await sansu.goto("/");
      await box(sansu, sansuOpen).click();
      const status = wall(sansu).getByRole("status");
      await expect(status).toHaveText(MEET);
      await expect(wall(sansu).getByTestId("wall-heart")).toHaveAttribute(
        "data-state",
        reduced ? "resting" : "meeting",
      );
      await expect(sansu.locator('[data-stamp="settling"]')).toHaveCount(0);
      await expect(status).toHaveText("", { timeout: 8_000 });
      await expect(row(sansu, "sansu")).toContainText("Day won");
      await expect(wall(sansu).getByTestId("wall-heart")).toHaveCount(1);
      await expect(wall(sansu).getByTestId("wall-heart")).toHaveAttribute("data-state", "resting");

      // Samu catches up on the next view, once per viewer and day.
      await samu.reload();
      await expect(wall(samu).getByRole("status")).toHaveText(MEET);
      const heart = wall(samu).getByTestId("wall-heart");
      await expect(heart).toHaveCount(1);
      await expect(heart).toHaveAttribute("data-state", reduced ? "resting" : "meeting");
      await expect(wall(samu).getByRole("status")).toHaveText("", { timeout: 8_000 });
      await expect(heart).toHaveAttribute("data-state", "resting");
      await samu.reload();
      await expect(wall(samu).getByTestId("wall-heart")).toHaveCount(1);
      await expect(wall(samu).getByRole("status")).toHaveText("");
      await samu.context().close();
      await sansu.context().close();
    });
  });
}

test("first ink draws the date strokes and outranks the brick", async ({ page, samuApi, sansuApi }) => {
  const today = todayInAppTz();
  await clearList(samuApi, today);
  await clearList(sansuApi, today);
  const [x, y] = [uniqueTitle("Ink A"), uniqueTitle("Ink B")];
  await addTask(samuApi, today, x);
  await addTask(samuApi, today, y);
  await page.route(
    "**/api/tasks/*",
    async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      const res = await route.fetch();
      const body = (await res.json()) as { task: Task; drawMark: boolean };
      await route.fulfill({ response: res, json: { ...body, drawMark: true } });
    },
    { times: 1 },
  );
  await page.goto("/");
  await box(page, x).click();
  await expect(page.getByTestId("date-ink")).toHaveAttribute("data-state", "drawing");
  await expect(page.locator("[data-dropping]")).toHaveCount(0);
  await expect(page.getByTestId("date-ink")).toHaveAttribute("data-state", "rest");
});

test("say hi keeps drafts, sends love and marks only displayed mail", async ({
  browser,
  samuApi,
  sansuApi,
}) => {
  const incoming = uniqueTitle("From Sansu");
  const posted = await sansuApi.post("/api/cheers", { ...write, data: { message: incoming } });
  expect(posted.ok()).toBe(true);
  const incomingId = ((await posted.json()) as { id: number }).id;
  const samu = await openAs(browser, "samu", false);
  const seen: number[] = [];
  samu.on("request", (r) => {
    const m = /\/api\/cheers\/(\d+)\/seen$/.exec(r.url());
    if (m && r.method() === "PUT") seen.push(Number(m[1]));
  });
  await samu.goto("/");
  await samu.getByRole("button", { name: /^Chat/ }).click();
  const dialog = samu.getByRole("dialog", { name: "Chat with Sansu" });
  const field = dialog.getByRole("textbox", { name: "Chat message" });
  await expect(dialog.getByRole("button", { name: "Back" })).toBeFocused();
  await dialog.getByRole("button", { name: "Thinking of you" }).click();
  await expect(field).toHaveValue("Thinking of you");
  await expect(dialog.getByRole("button", { name: "Proud of you" })).toHaveCount(0);
  const message = `Thinking of you ${uniqueTitle("always")}`;
  await field.fill(message);

  await samu.route("**/api/cheers", (r) =>
    r.request().method() === "POST" ? r.fulfill(fail) : r.fallback(),
  );
  await dialog.getByRole("button", { name: "Send" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Couldn’t send");
  await expect(field).toHaveValue(message);
  await samu.unrouteAll();
  await dialog.getByRole("button", { name: "Send" }).click();
  await expect(dialog.getByText("Sent.")).toBeVisible();
  await expect(dialog.getByTestId("send-heart")).toHaveCount(3);
  await expect(field).toHaveValue("");
  await expect(dialog.getByText(message)).toBeVisible();

  const item = dialog.locator(`[data-cheer-id="${incomingId}"]`);
  await item.scrollIntoViewIfNeeded();
  await expect(item.getByTestId("mail-heart")).toBeVisible();
  await expect.poll(() => seen.includes(incomingId)).toBe(true);
  const list = (await (await samuApi.get("/api/cheers")).json()) as {
    items: { id: number; fromUser: UserId }[];
  };
  const mine = list.items.filter((c) => c.fromUser === "samu").map((c) => c.id);
  expect(seen.filter((id) => mine.includes(id))).toEqual([]);
  await dialog.getByRole("button", { name: "Back" }).click();

  // The partner view never shows private reflections.
  const past = plusDays(todayInAppTz(), -42);
  const secret = uniqueTitle("Private win");
  const data = { energy: 3, mood: 3, hours: 1, wins: secret, blockers: secret, tomorrow: secret };
  expect((await sansuApi.put(`/api/checkins/${past}`, { ...write, data })).ok()).toBe(true);
  await samu.goto(`/?date=${past}`);
  await wall(samu).getByRole("button", { name: /Sansu/ }).click();
  const pastDialog = samu.getByRole("dialog", { name: /Sansu ·/ });
  await expect(pastDialog.getByText("Check-in", { exact: true })).toBeVisible();
  await expect(pastDialog).not.toContainText(secret);
  await samu.context().close();
});
