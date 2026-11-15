import { test, expect, uniqueTitle } from "./fixtures";

test.describe("Shared space", () => {
  test("a class added by one person shows up for the other", async ({ samuPage, sansuApi }) => {
    const title = uniqueTitle("DBMS lecture");
    await samuPage.goto("/shared");
    await samuPage.getByRole("tab", { name: "Classes" }).click();
    await samuPage.getByTestId("class-add").first().click();

    const sheet = samuPage.getByRole("dialog");
    await sheet.getByLabel("Title").fill(title);
    await sheet.getByRole("button", { name: "Wed" }).click();
    await sheet.getByLabel("Starts").fill("10:00");
    await sheet.getByLabel("Ends").fill("11:30");
    const saved = samuPage.waitForResponse((r) => r.url().endsWith("/api/classes") && r.request().method() === "POST");
    await sheet.getByRole("button", { name: /save|add class/i }).click();
    expect((await saved).status()).toBe(200);
    await expect(samuPage.getByTestId("class-row").filter({ hasText: title }).first()).toBeVisible();

    const classes = (await (await sansuApi.get("/api/classes")).json()) as Array<{ title: string; weekday: number }>;
    expect(classes.find((slot) => slot.title === title)?.weekday).toBe(3);
  });

  test("a class that ends before it starts is refused", async ({ samuApi }) => {
    const response = await samuApi.post("/api/classes", {
      data: { title: uniqueTitle("Backwards"), weekday: 2, start: "12:00", end: "09:00", who: "both" },
    });
    expect(response.status()).toBe(400);
  });

  test("notes are shared, and a stale edit is refused instead of overwriting", async ({ samuApi, sansuApi }) => {
    const created = await samuApi.post("/api/notes", { data: { title: uniqueTitle("OS notes"), body: "Paging" } });
    expect(created.status()).toBe(200);
    const note = (await created.json()) as { id: number; version: number };

    const fresh = await sansuApi.patch(`/api/notes/${note.id}`, { data: { version: note.version, body: "Paging, TLB" } });
    expect(fresh.status()).toBe(200);

    const stale = await samuApi.patch(`/api/notes/${note.id}`, { data: { version: note.version, body: "Overwrite" } });
    expect(stale.status()).toBe(409);
    const conflict = (await stale.json()) as { note: { body: string } };
    expect(conflict.note.body).toBe("Paging, TLB");
  });

  test("the old deadlines address opens the shared space", async ({ samuPage }) => {
    await samuPage.goto("/deadlines");
    await expect(samuPage).toHaveURL(/\/shared/);
  });
});
