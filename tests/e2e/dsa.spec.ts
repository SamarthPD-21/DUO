import type { DsaOverview, ProblemEntry } from "../../lib/types";
import { test, expect, todayInAppTz, uniqueTitle } from "./fixtures";

function daysAgo(days: number): string {
  const date = new Date(`${todayInAppTz()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

test.describe("DSA", () => {
  test("handles that cannot be fetched leave the page usable", async ({ samuPage, samuApi }) => {
    const saved = await samuApi.put("/api/dsa/handles", {
      data: { leetcode: "duo-e2e-nobody", codeforces: "duo-e2e-nobody", codechef: "" },
    });
    expect(saved.status()).toBe(200);

    const loaded = samuPage.waitForResponse((r) => r.url().endsWith("/api/dsa") && r.request().method() === "GET");
    await samuPage.goto("/dsa");
    expect((await loaded).status()).toBe(200);
    await expect(samuPage.getByTestId("my-dsa-wall")).toBeVisible({ timeout: 15_000 });
    await expect(samuPage.getByTestId("dsa-refresh")).toBeVisible({ timeout: 15_000 });

    // The judges are unreachable or reject the handle in tests; the page must stay up either way.
    await samuPage.getByTestId("dsa-refresh").click();
    await expect(samuPage.getByTestId("my-dsa-wall")).toBeVisible({ timeout: 15_000 });
    await expect(samuPage.getByText(/application error/i)).toHaveCount(0);
  });

  test("the settings sheet saves handles and the daily target", async ({ samuPage, samuApi }) => {
    expect((await samuApi.put("/api/dsa/settings", { data: { dailyTarget: 3 } })).status()).toBe(200);
    await samuPage.goto("/dsa");
    await samuPage.getByTestId("dsa-settings").click();
    await samuPage.getByTestId("handle-codechef").fill("duo_e2e_chef");
    await expect(samuPage.getByTestId("dsa-target")).toContainText("3");
    await samuPage.getByRole("button", { name: "One more problem" }).click();
    await expect(samuPage.getByTestId("dsa-target")).toContainText("4");
    const saved = samuPage.waitForResponse(
      (r) => r.url().endsWith("/api/dsa/settings") && r.request().method() === "PUT",
    );
    await samuPage.getByRole("dialog").getByRole("button", { name: /save/i }).click();
    expect((await saved).status()).toBe(200);

    const overview = (await (await samuApi.get("/api/dsa")).json()) as DsaOverview;
    expect(overview.me.target).toBe(4);
    expect(overview.me.judges.map((judge) => judge.handle)).toContain("duo_e2e_chef");

    // Put the default back so the Today wall keeps its usual size for other specs.
    expect((await samuApi.put("/api/dsa/settings", { data: { dailyTarget: 3 } })).status()).toBe(200);
  });

  test("a second handle can be added from a missing-handle row", async ({ samuPage, samuApi }) => {
    expect((await samuApi.put("/api/dsa/handles", {
      data: { codeforces: "duo_e2e_cf", leetcode: "", codechef: "" },
    })).status()).toBe(200);

    await samuPage.goto("/dsa");
    await expect(samuPage.getByTestId("add-handle-leetcode")).toBeVisible();
    await expect(samuPage.getByTestId("add-handle-codechef")).toBeVisible();

    await samuPage.getByTestId("add-handle-leetcode").click();
    const sheet = samuPage.getByRole("dialog", { name: "Handles and target" });
    await expect(sheet).toBeVisible();
    await sheet.getByTestId("handle-leetcode").fill("duo_e2e_leetcode");
    const saved = samuPage.waitForResponse(
      (r) => r.url().endsWith("/api/dsa/handles") && r.request().method() === "PUT",
    );
    await sheet.getByRole("button", { name: "Save", exact: true }).click();
    expect((await saved).status()).toBe(200);
    await expect(samuPage.getByTestId("add-handle-leetcode")).toHaveCount(0);

    expect((await samuApi.put("/api/dsa/handles", {
      data: { codeforces: "duo_e2e_cf", leetcode: "", codechef: "" },
    })).status()).toBe(200);
  });

  test("logging a problem adds it to my list", async ({ samuPage }) => {
    const title = uniqueTitle("Two sum");
    await samuPage.goto("/dsa");
    await samuPage.getByTestId("problem-log-add").click();
    await samuPage.getByTestId("problem-title").fill(title);
    await samuPage.getByLabel("Link").fill("https://leetcode.com/problems/two-sum/");
    const created = samuPage.waitForResponse(
      (r) => r.url().endsWith("/api/problems") && r.request().method() === "POST",
    );
    await samuPage.getByTestId("problem-save").click();
    expect((await created).status()).toBe(200);
    await expect(samuPage.getByTestId("problem-row").filter({ hasText: title }).first()).toBeVisible();
  });

  test("a finished revision leaves the due queue", async ({ samuPage, samuApi }) => {
    const title = uniqueTitle("Course schedule");
    const created = await samuApi.post("/api/problems", {
      data: { title, url: "https://leetcode.com/problems/course-schedule/", platform: "leetcode", difficulty: "medium", solvedOn: daysAgo(5) },
    });
    expect(created.status()).toBe(200);
    const problem = (await created.json()) as ProblemEntry;

    await samuPage.goto("/dsa");
    const row = samuPage.getByTestId("revision-row").filter({ hasText: title });
    await expect(row).toBeVisible();
    const revised = samuPage.waitForResponse(
      (r) => r.url().endsWith(`/api/problems/${problem.id}`) && r.request().method() === "PATCH",
    );
    await row.getByTestId("revision-done").click();
    expect((await revised).status()).toBe(200);
    await expect(
      samuPage.getByTestId("revision-row").filter({ hasText: title }),
    ).toHaveCount(0);

    const due = (await (await samuApi.get("/api/problems?due=1")).json()) as ProblemEntry[];
    expect(due.map((entry) => entry.id)).not.toContain(problem.id);
  });

  test("the contest toggle marks me as going", async ({ samuPage, samuApi }) => {
    const overview = (await (await samuApi.get("/api/dsa")).json()) as DsaOverview;
    test.skip(overview.contests.length === 0, "No upcoming contests could be fetched");
    const contest = overview.contests[0];
    const wasGoing = contest.going.includes("samu");

    await samuPage.goto("/dsa");
    const row = samuPage.getByTestId("contest-row").filter({ hasText: contest.name }).first();
    const toggled = samuPage.waitForResponse((r) => r.url().includes("/api/contests/") && r.request().method() === "PUT");
    await row.getByTestId("contest-going").click();
    expect((await toggled).status()).toBe(200);

    const after = (await (await samuApi.get("/api/dsa")).json()) as DsaOverview;
    const same = after.contests.find((entry) => entry.id === contest.id);
    expect(same?.going.includes("samu")).toBe(!wasGoing);
    await samuApi.put(`/api/contests/${encodeURIComponent(contest.id)}/plan`, { data: { going: wasGoing } });
  });

  test("today's wall counts the DSA target", async ({ samuPage, samuApi }) => {
    const overview = (await (await samuApi.get("/api/dsa")).json()) as DsaOverview;
    await samuPage.goto("/");
    const link = samuPage.getByTestId("today-dsa-link");
    await expect(link).toContainText(`Solve ${overview.me.target} problems today`);
    await expect(link).toContainText(`${overview.me.solvedToday} of ${overview.me.target}`);
    await link.click();
    await expect(samuPage).toHaveURL(/\/dsa$/);
  });
});

test("a problem can be logged without a link", async ({ samuApi }) => {
  const response = await samuApi.post("/api/problems", {
    data: { title: uniqueTitle("Two pointers drill"), platform: "other", difficulty: "easy", solvedOn: todayInAppTz() },
  });
  expect(response.status()).toBe(200);
});
