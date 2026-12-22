import type { Day } from "../../shared/types";
import { E2E, expect, plusDays, test, todayInAppTz } from "./fixtures";

test("our week charts both people and supports keyboard selection", async ({ page, samuApi, sansuApi }) => {
  const headers = { origin: E2E.baseURL };
  const today = todayInAppTz();
  const yesterday = plusDays(today, -1);
  const dayBefore = plusDays(today, -2);
  // Other tests share this planner, so count from whatever they left behind.
  const { work } = (await (await samuApi.get(`/api/day?date=${today}`)).json()) as Day;
  const minutesBefore = (who: "samu" | "sansu") =>
    work.reduce((sum, day) => sum + day.members[who].focusMinutes, 0);
  const samuTotal = minutesBefore("samu") + 23 + 10;
  const sansuTotal = minutesBefore("sansu") + 24 + 11;
  const entries = await Promise.all(
    [samuApi, sansuApi].map(async (api, index) => {
      const response = await api.post("/api/focus", {
        headers,
        data: {
          date: yesterday,
          minutes: 23 + index,
          trackId: null,
          taskId: null,
          note: "",
          requestId: crypto.randomUUID(),
        },
      });
      expect(response.status()).toBe(201);
      return { api, id: ((await response.json()) as { id: number }).id };
    }),
  );
  const older = await Promise.all(
    [samuApi, sansuApi].map(async (api, index) => {
      const response = await api.post("/api/focus", {
        headers,
        data: {
          date: dayBefore,
          minutes: 10 + index,
          trackId: null,
          taskId: null,
          note: "",
          requestId: crypto.randomUUID(),
        },
      });
      expect(response.status()).toBe(201);
      return { api, id: ((await response.json()) as { id: number }).id };
    }),
  );

  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const chart = page.getByRole("region", { name: "Our week" });
    await expect(chart.getByRole("button", { name: "Tasks done", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const entry = await page.getByRole("textbox", { name: "Add a task" }).boundingBox();
    const graph = await chart.boundingBox();
    expect(entry && graph && entry.y + entry.height < graph.y).toBe(true);

    await chart.getByRole("button", { name: "Focus minutes", exact: true }).click();
    await expect(chart.getByText(`${samuTotal + sansuTotal} focus minutes together`)).toBeVisible();
    await expect(
      chart.locator("p:not(.sr-only)", { hasText: "You both focused 2 days running." }),
    ).toBeVisible();

    const dayButtons = chart.getByRole("button", { name: /Samu \d+, Sansu \d+/ });
    await expect(dayButtons).toHaveCount(7);
    await dayButtons.last().focus();
    await page.keyboard.press("Home");
    await expect(dayButtons.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(dayButtons.last()).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(dayButtons.nth(5)).toBeFocused();
    await expect(chart.getByText(/Samu 23 · Sansu 24/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(chart.getByText(/Samu 23 · Sansu 24/)).toHaveCount(0);

    await chart.getByText("View data table").click();
    const table = chart.getByRole("table");
    await expect(table).toBeVisible();
    await expect(table.getByRole("row", { name: /Total/i })).toContainText(String(samuTotal));
    await expect(chart.getByRole("columnheader", { name: "Samu" })).toBeVisible();
    await expect(chart.getByRole("columnheader", { name: "Sansu" })).toBeVisible();
  } finally {
    await Promise.all(
      [...entries, ...older].map(({ api, id }) => api.delete(`/api/focus/${id}`, { headers })),
    );
  }
});
