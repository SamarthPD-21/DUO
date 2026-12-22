import { expect, test, uniqueTitle } from "./fixtures";

test("Samu’s phone and Sansu’s laptop use the same chat", async ({ samuPage, sansuPage }) => {
  await sansuPage.route("**/api/cheers", (route) => route.fulfill({ status: 503 }), { times: 1 });
  for (const page of [samuPage, sansuPage]) {
    await page.setViewportSize(
      page === samuPage ? { width: 360, height: 740 } : { width: 1440, height: 900 },
    );
    await page.goto("/");
    await page.getByRole("button", { name: /^Chat/ }).click();
    await expect(page.getByRole("log", { name: "Chat messages" })).toBeVisible();
    const drawer = await page.getByRole("dialog", { name: /^Chat with/ }).boundingBox();
    expect(drawer?.width).toBe(page === samuPage ? 360 : 448);
  }

  const sansuChat = sansuPage.getByRole("dialog", { name: "Chat with Samu" });
  await expect(sansuChat.getByRole("alert")).toContainText("Reconnecting");
  await sansuChat.getByRole("button", { name: "Try again" }).click();
  await expect(sansuChat.getByRole("alert")).toHaveCount(0);

  const message = uniqueTitle("Coffee after practice?");
  const reply = uniqueTitle("Yes, save me a seat");
  const samuLog = samuPage.getByRole("log", { name: "Chat messages" });
  const sansuLog = sansuPage.getByRole("log", { name: "Chat messages" });
  const draft = sansuPage.getByRole("textbox", { name: "Chat message" });
  await draft.fill(reply);

  await samuPage.getByRole("textbox", { name: "Chat message" }).fill(message);
  await samuPage.getByRole("button", { name: "Send", exact: true }).click();
  await expect(samuLog.getByText(message)).toBeVisible();
  await expect(sansuLog.getByText(message)).toBeVisible();
  await expect(draft).toHaveValue(reply);
  await sansuPage.keyboard.press("Escape");
  await expect(sansuPage.getByRole("button", { name: /^Chat/ })).toBeFocused();
  await sansuPage.getByRole("button", { name: /^Chat/ }).click();
  await expect(draft).toHaveValue(reply);
  await expect(samuLog.getByRole("article").filter({ hasText: message })).toContainText("Seen");

  await sansuPage.getByRole("button", { name: "Send", exact: true }).click();
  await expect(samuLog.getByText(reply)).toBeVisible();
  expect(
    await samuPage.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);

  await samuPage.reload();
  await samuPage.getByRole("button", { name: /^Chat/ }).click();
  await expect(samuLog.getByText(reply)).toBeVisible();
});
