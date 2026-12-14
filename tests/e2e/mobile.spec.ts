import { test, expect, todayInAppTz } from "./fixtures";

// The narrowest phone layout must never scroll sideways, even with very long user text.
test.use({ viewport: { width: 360, height: 780 } });

test("pages fit a 360px screen even with a very long task title", async ({ samuPage, samuApi }) => {
  const longTitle = `Read${"ingthroughthepaper".repeat(8)}`;
  const created = await samuApi.post("/api/tasks", { data: { date: todayInAppTz(), title: longTitle } });
  expect(created.status()).toBe(200);

  for (const path of ["/", "/dsa", "/plan", "/duo", "/shared"]) {
    await samuPage.goto(path);
    await samuPage.waitForLoadState("networkidle");
    const overflow = await samuPage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
