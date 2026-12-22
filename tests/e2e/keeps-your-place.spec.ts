import type { Block, Cheer, Page as Paged, Track } from "../../shared/types";
import { E2E, expect, plusDays, test, todayInAppTz, uniqueTitle } from "./fixtures";

const headers = { origin: E2E.baseURL };

test("a long chat reopens at its newest message, even after a stalled read", async ({
  samuPage,
  samuApi,
}) => {
  const cheers = async () => ((await (await samuApi.get("/api/cheers")).json()) as Paged<Cheer>).items;
  for (let i = 0; i < 20; i++) {
    const sent = await samuApi.post("/api/cheers", {
      headers,
      data: { message: `Line ${i} of a long talk` },
    });
    expect(sent.ok()).toBe(true);
  }
  const last = uniqueTitle("The newest line");
  expect((await samuApi.post("/api/cheers", { headers, data: { message: last } })).ok()).toBe(true);
  for (const item of await cheers()) {
    if (item.fromUser === "sansu" && !item.seen) {
      await samuApi.put(`/api/cheers/${item.id}/seen`, { headers, data: {} });
    }
  }

  await samuPage.setViewportSize({ width: 390, height: 700 });
  await samuPage.goto("/");
  const open = samuPage.getByRole("button", { name: /^Chat with/ });
  const chat = samuPage.getByRole("dialog", { name: "Chat with Sansu" });

  // The first read never answers. Closing must drop it, so opening again can load.
  let stalled = 0;
  await samuPage.route(
    (url) => url.pathname === "/api/cheers",
    (route) => (stalled++ === 0 ? undefined : route.fallback()),
  );
  await open.click();
  await expect(chat.getByText("Loading messages…")).toBeVisible();
  await expect.poll(() => stalled).toBeGreaterThan(0);
  await chat.getByRole("button", { name: "Back" }).click();

  for (let opening = 0; opening < 2; opening++) {
    await open.click();
    await expect(chat.getByText(last)).toBeInViewport();
    await chat.getByRole("button", { name: "Back" }).click();
    await expect(chat).toHaveCount(0);
  }
});

test("adding a track keeps a rename that is still being typed", async ({ samuPage, samuApi }) => {
  const name = uniqueTitle("Contests");
  const track = (await (await samuApi.post("/api/tracks", { headers, data: { name } })).json()) as Track;
  const added = uniqueTitle("Reading");
  try {
    await samuPage.goto("/");
    await samuPage
      .getByRole("button", { name: /^(Account, )?Samu$/ })
      .locator("visible=true")
      .click();
    const account = samuPage.getByRole("dialog", { name: "Account" });
    await account.getByText("Tracks", { exact: true }).click();
    await account.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
    await account.getByRole("textbox", { name: "Track name", exact: true }).fill("Half typed");
    await account.getByLabel("New track").fill(added);
    await account.getByRole("button", { name: "Add track" }).click();
    await expect(account.getByText(added, { exact: true })).toBeVisible();
    await expect(account.getByRole("textbox", { name: "Track name", exact: true })).toHaveValue("Half typed");
  } finally {
    const tracks = (await (await samuApi.get("/api/tracks")).json()) as Track[];
    for (const { id } of tracks.filter((item) => item.id === track.id || item.name === added)) {
      await samuApi.delete(`/api/tracks/${id}`, { headers });
    }
  }
});

test("a finished block stays finished when its date is changed and changed back", async ({
  page,
  samuApi,
}) => {
  const today = todayInAppTz();
  const title = uniqueTitle("Finished block");
  const data = { date: today, start: "06:00", end: "06:30", title, trackId: null, kind: "focus" };
  const block = (await (await samuApi.post("/api/blocks", { headers, data })).json()) as Block;
  await samuApi.patch(`/api/blocks/${block.id}`, { headers, data: { done: true } });
  try {
    await page.goto("/week");
    await page.getByRole("region", { name: "Plan for the day" }).getByRole("button", { name: title }).click();
    const sheet = page.getByRole("dialog", { name: "Edit block" });
    const done = sheet.getByRole("checkbox", { name: "Done" });
    await sheet.getByLabel("Date", { exact: true }).fill(plusDays(today, 1));
    await expect(done).not.toBeChecked();
    await expect(done).toBeDisabled();
    await sheet.getByLabel("Date", { exact: true }).fill(today);
    await expect(done).toBeChecked();
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: `Mark ${title} as not done` })).toBeChecked();
  } finally {
    await samuApi.delete(`/api/blocks/${block.id}`, { headers });
  }
});
