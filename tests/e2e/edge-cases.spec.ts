import type { Page } from "@playwright/test";
import { E2E, test, expect, uniqueTitle, todayInAppTz, plusDays } from "./fixtures";

test.describe("layout and motion", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("no sideways scroll on signed-in views", async ({ page }) => {
    for (const path of ["/", "/practice", "/week"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => {
        const el = document.documentElement;
        return { sw: el.scrollWidth, cw: el.clientWidth };
      });
      expect(overflow.sw - overflow.cw, `overflow on ${path}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("reduced motion keeps task and cheer flows usable", async ({ samuPage, sansuPage }) => {
    await samuPage.goto("/");
    const title = uniqueTitle("Reduced motion task");
    await samuPage.getByLabel("Add a task").fill(title);
    await samuPage.getByRole("button", { name: "Add", exact: true }).click();
    const box = samuPage.getByRole("checkbox", { name: `Mark ${title} as done` });
    await expect(box).toBeVisible();
    await box.click();
    await expect(samuPage.getByText("Task done.")).toBeVisible();
    await expect(samuPage.getByRole("button", { name: "Undo" })).toBeVisible();

    await sansuPage.goto("/");
    await sansuPage.getByRole("button", { name: /^Chat/ }).click();
    const dialog = sansuPage.getByRole("dialog", { name: "Chat with Samu" });
    const msg = uniqueTitle("Calm hi");
    await dialog.getByRole("textbox", { name: "Chat message" }).fill(msg);
    await dialog.getByRole("button", { name: "Send" }).click();
    await expect(dialog.getByText(msg)).toBeVisible();
  });

  test("both done celebration appears under reduced motion", async ({ samuPage, sansuPage }) => {
    const today = todayInAppTz();
    const a = uniqueTitle("Both A");
    const b = uniqueTitle("Both B");

    async function clearOpen(page: Page) {
      for (let i = 0; i < 40; i++) {
        const open = page.getByRole("checkbox", { name: /Mark .* as done/ });
        const n = await open.count();
        if (n === 0) return;
        await open.first().click();
        await expect(open).toHaveCount(n - 1);
      }
    }

    await samuPage.goto(`/?date=${today}`);
    await samuPage.getByLabel("Add a task").fill(a);
    await samuPage.getByRole("button", { name: "Add", exact: true }).click();
    await expect(samuPage.getByRole("checkbox", { name: `Mark ${a} as done` })).toBeVisible();
    await clearOpen(samuPage);

    await sansuPage.goto(`/?date=${today}`);
    await sansuPage.getByLabel("Add a task").fill(b);
    await sansuPage.getByRole("button", { name: "Add", exact: true }).click();
    await expect(sansuPage.getByRole("checkbox", { name: `Mark ${b} as done` })).toBeVisible();
    await clearOpen(sansuPage);

    await sansuPage.evaluate((d) => localStorage.removeItem(`duo.flag.sansu.both.${d}`), today);
    await sansuPage.goto(`/?date=${today}`);
    await expect(sansuPage.getByRole("status").filter({ hasText: "You both did it today." })).toBeVisible();
  });
});

test.describe("more v5 coverage", () => {
  test("carry moves task to today and removes it from yesterday", async ({ page }) => {
    const today = todayInAppTz();
    const yesterday = plusDays(today, -1);
    const title = uniqueTitle("Carry source");
    await page.goto(`/?date=${yesterday}`);
    await page.getByLabel("Add a task").fill(title);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("button", { name: title }).first()).toBeVisible();

    await page.goto("/");
    await page.getByRole("button", { name: /From yesterday/ }).click();
    const carry = page.getByRole("dialog", { name: "From yesterday" });
    await carry.getByLabel(title).check();
    await carry.getByRole("button", { name: "Move to today" }).click();
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeVisible();

    await page.goto(`/?date=${yesterday}`);
    await expect(page.getByRole("button", { name: title })).toHaveCount(0);
  });

  test("future day is planning-only", async ({ page }) => {
    const tomorrow = plusDays(todayInAppTz(), 1);
    const title = uniqueTitle("Future");
    await page.goto(`/?date=${tomorrow}`);
    await page.getByLabel("Add a task").fill(title);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("region", { name: "My list" }).getByText("Planning only")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as done` })).toBeDisabled();
  });

  test("disconnect handle asks for confirmation even if refreshing after save fails", async ({
    page,
    samuApi,
  }) => {
    await page.route("**/api/sync", (route) => route.fulfill({ json: { ok: true } }));
    await page.goto("/practice");
    await page.route("**/api/practice?*", (route) => route.fulfill({ status: 503 }));
    await page.getByRole("button", { name: "Handles and target" }).click();
    const settings = page.getByRole("dialog", { name: "Handles and target" });
    await settings.getByLabel("LeetCode handle").fill("someone");
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog", { name: "Handles and target" })).toHaveCount(0);
    await expect(page.getByText("someone")).toBeVisible();

    await page.getByRole("button", { name: "Handles and target" }).click();
    const settings2 = page.getByRole("dialog", { name: "Handles and target" });
    await expect(settings2.getByLabel("LeetCode handle")).toHaveValue("someone");
    await settings2.getByLabel("LeetCode handle").fill("");
    await settings2.getByRole("button", { name: "Save" }).click();
    await expect(settings2.getByText("Disconnect this handle?")).toBeVisible();
    await settings2.getByRole("button", { name: "Cancel" }).click();
    await settings2.getByRole("button", { name: "Save" }).click();
    await expect(settings2.getByText("Disconnect this handle?")).toBeVisible();
    // A different device changes the handle after the confirmation is shown.
    const write = { headers: { origin: E2E.baseURL } };
    const newer = await samuApi.put("/api/handles", { ...write, data: { leetcode: "new-handle" } });
    expect(newer.ok()).toBe(true);
    await settings2.getByRole("button", { name: "Disconnect", exact: true }).click();
    await expect(settings2.getByRole("alert")).toContainText("handle changed elsewhere");
    const fresh = await samuApi.get(`/api/practice?date=${todayInAppTz()}`);
    expect(await fresh.json()).toMatchObject({
      judges: expect.arrayContaining([
        expect.objectContaining({ platform: "leetcode", handle: "new-handle" }),
      ]),
    });

    await page.unroute("**/api/practice?*");
    await page.reload();
    await page.getByRole("button", { name: "Handles and target" }).click();
    await expect(settings2.getByLabel("LeetCode handle")).toHaveValue("new-handle");
    await settings2.getByLabel("LeetCode handle").fill("");
    await settings2.getByRole("button", { name: "Save" }).click();
    await settings2.getByRole("button", { name: "Disconnect", exact: true }).click();
    await expect(settings2).toHaveCount(0);
    await expect(page.getByText("new-handle")).toHaveCount(0);
  });

  test("a handle saved elsewhere or a refresh while open still needs the disconnect confirmation", async ({
    page,
    samuApi,
  }) => {
    const write = { headers: { origin: E2E.baseURL } };
    await page.route("**/api/sync", (route) => route.fulfill({ json: { ok: true } }));
    let stale = false;
    await page.route(
      (url) => url.pathname === "/api/practice",
      (route) => (stale ? route.fulfill({ status: 503 }) : route.continue()),
    );
    await page.goto("/practice");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // The handle is saved on another device while this page cannot refresh: the sheet opens empty.
    stale = true;
    expect((await samuApi.put("/api/handles", { ...write, data: { leetcode: "elsewhere" } })).ok()).toBe(
      true,
    );
    await page.getByRole("button", { name: "Handles and target" }).click();
    const settings = page.getByRole("dialog", { name: "Handles and target" });
    await expect(settings.getByLabel("LeetCode handle")).toHaveValue("");
    stale = false;
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(settings.getByText("Disconnect this handle?")).toBeVisible();
    await settings.getByRole("button", { name: "Cancel" }).click();
    await settings.getByLabel("Close").click();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("elsewhere", { exact: true })).toBeVisible();

    // A refresh lands while the sheet is open: the cleared handle still asks first.
    await page.getByRole("button", { name: "Handles and target" }).click();
    await expect(settings.getByLabel("LeetCode handle")).toHaveValue("elsewhere");
    const refreshed = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/practice");
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await refreshed;
    await settings.getByLabel("LeetCode handle").fill("");
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(settings.getByText("Disconnect this handle?")).toBeVisible();
    await settings.getByRole("button", { name: "Disconnect", exact: true }).click();
    await expect(settings).toHaveCount(0);
    await expect(page.getByText("elsewhere", { exact: true })).toHaveCount(0);
  });

  test("problem log delete updates the list", async ({ page }) => {
    const title = uniqueTitle("Delete me");
    await page.goto("/practice");
    await page.getByRole("button", { name: "Log problem" }).click();
    const log = page.getByRole("dialog", { name: "Log problem" });
    await log.getByLabel("Title").fill(title);
    await log.getByRole("button", { name: "Save problem" }).click();
    await expect(page.getByText(title)).toBeVisible();

    await page.getByRole("button", { name: "Open problem log" }).click();
    const sheet = page.getByRole("dialog", { name: "Problem log" });
    await expect(sheet.getByText(title)).toBeVisible();
    await sheet.getByRole("button", { name: `Delete ${title}`, exact: true }).click();
    const confirm = page.getByRole("dialog", { name: "Delete this problem?" });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByText(title)).toBeVisible();
    await confirm.getByRole("button", { name: "Delete problem" }).click();
    await expect(confirm).toHaveCount(0);
    await expect(sheet.getByText(title)).toHaveCount(0);
    await sheet.getByLabel("Close").click();
    await expect(page.getByText(title)).toHaveCount(0);
  });
});
