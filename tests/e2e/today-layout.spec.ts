import type { Deadline } from "../../shared/types";
import { E2E, expect, plusDays, test, todayInAppTz, uniqueTitle } from "./fixtures";

const headers = { origin: E2E.baseURL };

test("a note posted from Today reaches the other person's card without opening the chat", async ({
  samuPage,
  sansuPage,
}) => {
  await Promise.all([samuPage.goto("/"), sansuPage.goto("/")]);
  const note = uniqueTitle("Proud of you");
  const box = samuPage.getByRole("textbox", { name: "Note to Sansu" });
  const post = samuPage.getByRole("button", { name: "Post note to Sansu" });

  await samuPage.route("**/api/cheers", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await box.fill(note);
  await post.click();
  await expect(samuPage.getByText("Couldn’t send. Your note is still here.")).toBeVisible();
  await expect(box).toHaveValue(note);

  await post.click();
  await expect(box).toHaveValue("");
  await expect(samuPage.getByRole("button", { name: /^Chat with Sansu/ })).toContainText(note);

  // Coming back to the tab is enough to see it.
  await sansuPage.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const preview = sansuPage.getByRole("button", { name: /^Chat with Samu, \d+ unread messages?/ });
  await expect(preview).toContainText(note);
  await preview.click();
  await expect(sansuPage.getByRole("log").getByText(note)).toBeVisible();
  await sansuPage.getByRole("dialog").getByRole("button", { name: "Back" }).click();
  await expect(sansuPage.getByRole("button", { name: /^Chat with Samu, \d+ unread/ })).toHaveCount(0);
});

test("on a phone, our day and chat come first, then the list, then the week", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const parts = [
    page.getByRole("heading", { level: 1 }),
    page.getByRole("region", { name: "Our day" }),
    page.getByRole("textbox", { name: "Note to Sansu" }),
    page.getByRole("region", { name: "My list" }),
    page.getByRole("region", { name: "Our week" }),
  ];
  const tops = await Promise.all(parts.map(async (part) => (await part.boundingBox())!.y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect(tops[2], "chat is on the first screen").toBeLessThan(844);
});

test("tapping a deadline in the day's plan opens it, and Today is offered only on other days", async ({
  page,
  samuApi,
}) => {
  const today = todayInAppTz();
  const title = uniqueTitle("Mentor call");
  const data = { title, date: today, who: "both", note: "", isEstimate: false };
  const created = await samuApi.post("/api/deadlines", { headers, data });
  const { id } = (await created.json()) as Deadline;
  try {
    await page.goto("/week");
    await expect(page.getByRole("main").getByRole("button", { name: "Today", exact: true })).toHaveCount(0);
    const plan = page.getByRole("region", { name: "Plan for the day" });
    await plan.getByRole("button", { name: title }).click();
    const sheet = page.getByRole("dialog", { name: "Edit deadline" });
    await expect(sheet.getByLabel("Title")).toHaveValue(title);
    await page.keyboard.press("Escape");

    await page.goto(`/week?date=${plusDays(today, 7)}`);
    await page.getByRole("main").getByRole("button", { name: "Today", exact: true }).click();
    await expect(plan.getByRole("button", { name: title })).toBeVisible();
  } finally {
    await samuApi.delete(`/api/deadlines/${id}`, { headers });
  }
});
