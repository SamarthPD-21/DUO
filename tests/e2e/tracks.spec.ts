import type { Track } from "../../shared/types";
import { E2E, expect, test, todayInAppTz, uniqueTitle } from "./fixtures";

test("editing a track updates the name on tasks already assigned to it", async ({ samuPage, samuApi }) => {
  const headers = { origin: E2E.baseURL };
  const original = uniqueTitle("Practice track");
  const renamed = uniqueTitle("Graphs and trees");
  const created = await samuApi.post("/api/tracks", { headers, data: { name: original } });
  expect(created.status()).toBe(201);
  const track = (await created.json()) as Track;
  const title = uniqueTitle("Review notes");
  const task = await samuApi.post("/api/tasks", {
    headers,
    data: { date: todayInAppTz(), title, trackId: track.id, estMinutes: 25, priority: 2, pinned: false },
  });
  expect(task.status()).toBe(201);

  await samuPage.setViewportSize({ width: 390, height: 844 });
  await samuPage.goto("/");
  await samuPage.getByRole("button", { name: "Account, Samu" }).click();
  const account = samuPage.getByRole("dialog", { name: "Account" });
  await account.getByText("Tracks", { exact: true }).click();
  await account.getByRole("button", { name: `Edit ${original}`, exact: true }).click();
  const input = account.getByRole("textbox", { name: "Track name", exact: true });
  await expect(input).toBeFocused();
  await input.fill(renamed);
  await samuPage.route(`**/api/tracks/${track.id}`, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await account.getByRole("button", { name: "Save", exact: true }).click();
  await expect(account.getByRole("alert")).toContainText("Couldn’t");
  await expect(input).toHaveValue(renamed);
  await account.getByRole("button", { name: "Save", exact: true }).click();
  await expect(account.getByRole("button", { name: `Edit ${renamed}`, exact: true })).toBeVisible();
  await account.getByRole("button", { name: "Close", exact: true }).click();

  await samuPage.getByRole("button", { name: title }).click();
  const select = samuPage.getByRole("combobox", { name: "Track", exact: true });
  await expect(select).toHaveValue(String(track.id));
  await expect(select.locator("option:checked")).toHaveText(renamed);

  await samuPage.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await samuPage.getByRole("button", { name: "Account, Samu" }).click();
  await account.getByText("Tracks", { exact: true }).click();
  const edit = account.getByRole("button", { name: `Edit ${renamed}`, exact: true });
  await edit.click();
  await account.getByRole("button", { name: "Delete track", exact: true }).click();
  const confirm = samuPage.getByRole("dialog", { name: "Delete track?" });
  await expect(confirm).toContainText("will be kept without a track");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(account.getByRole("textbox", { name: "Track name" })).toHaveValue(renamed);
  await account.getByRole("button", { name: "Delete track", exact: true }).click();
  await confirm.getByRole("button", { name: "Delete track", exact: true }).click();
  await expect(account.getByText(renamed, { exact: true })).toHaveCount(0);
  await expect(account.getByRole("textbox", { name: "Track name" })).toHaveCount(0);
  await account.getByRole("button", { name: "Close", exact: true }).click();
  await samuPage.getByRole("button", { name: title }).click();
  await expect(select.locator("option:checked")).toHaveText("No track");
});
