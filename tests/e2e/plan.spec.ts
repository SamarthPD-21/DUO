import type { TimeBlock } from "../../lib/types";
import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";

test.describe("Plan", () => {
  test("a time block shows in the agenda for both people", async ({ samuPage, sansuPage, samuApi }) => {
    const title = uniqueTitle("Graphs deep dive");
    const created = await samuApi.post("/api/blocks", {
      data: { date: todayInAppTz(), start: "07:00", end: "08:30", title, kind: "focus" },
    });
    expect(created.status()).toBe(200);

    for (const page of [samuPage, sansuPage]) {
      await page.goto("/plan");
      await expect(page.getByTestId("plan-day").first()).toBeVisible();
      await expect(page.getByTestId("plan-item").filter({ hasText: title })).toBeVisible();
    }
  });

  test("the add sheet creates a block for today", async ({ samuPage }) => {
    const title = uniqueTitle("Revise DP");
    await samuPage.goto("/plan");
    await samuPage.getByTestId("block-add").first().click();
    await samuPage.getByTestId("block-title").fill(title);
    await samuPage.getByTestId("block-date").fill(todayInAppTz());
    await samuPage.getByTestId("block-start").fill("18:00");
    await samuPage.getByTestId("block-end").fill("19:00");
    const created = samuPage.waitForResponse((r) => r.url().endsWith("/api/blocks") && r.request().method() === "POST");
    await samuPage.getByTestId("block-save").click();
    expect((await created).status()).toBe(200);
    await expect(samuPage.getByTestId("plan-item").filter({ hasText: title })).toBeVisible();
  });

  test("my own block can be ticked done and deleted", async ({ samuPage, samuApi }) => {
    const title = uniqueTitle("Mock interview");
    const created = await samuApi.post("/api/blocks", {
      data: { date: todayInAppTz(), start: "09:00", end: "10:00", title, kind: "dsa" },
    });
    expect(created.status()).toBe(200);
    const block = (await created.json()) as TimeBlock;

    await samuPage.goto("/plan");
    const item = samuPage.getByTestId("plan-item").filter({ hasText: title });
    await expect(item).toBeVisible();

    const ticked = samuPage.waitForResponse(
      (r) => r.url().endsWith(`/api/blocks/${block.id}`) && r.request().method() === "PATCH",
    );
    await item.getByTestId("block-done").click();
    expect((await ticked).status()).toBe(200);

    const removed = samuPage.waitForResponse(
      (r) => r.url().endsWith(`/api/blocks/${block.id}`) && r.request().method() === "DELETE",
    );
    await item.getByTestId("block-delete").click();
    await samuPage.getByRole("button", { name: "Delete", exact: true }).last().click();
    expect((await removed).status()).toBe(200);
    await expect(samuPage.getByTestId("plan-item").filter({ hasText: title })).toHaveCount(0);
  });

  test("the partner cannot change my blocks", async ({ samuApi, sansuApi }) => {
    const created = await samuApi.post("/api/blocks", {
      data: { date: todayInAppTz(), start: "11:00", end: "12:00", title: uniqueTitle("Mine"), kind: "other" },
    });
    const block = (await created.json()) as TimeBlock;
    expect((await sansuApi.patch(`/api/blocks/${block.id}`, { data: { done: true } })).status()).toBe(404);
    expect((await sansuApi.delete(`/api/blocks/${block.id}`)).status()).toBe(404);
  });

  test("the old goals and deadlines addresses open the plan", async ({ samuPage }) => {
    await samuPage.goto("/goals");
    await expect(samuPage).toHaveURL(/\/plan#goals$/);
    await samuPage.goto("/deadlines");
    await expect(samuPage).toHaveURL(/\/plan#deadlines$/);
  });
});
