import type { Page } from "@playwright/test";
import { E2E, test, expect, todayInAppTz, uniqueTitle } from "./fixtures";
import type { Contest, Practice, Problem, Solve, JudgeStats } from "../../shared/types";

// Practice is served from a fixture so judges, contests and the clock never depend on the network.
const MIN = 60_000;
const T = Date.parse("2026-12-15T03:55:00Z"); // 09:25 in Asia/Kolkata
const DAY = "2026-12-15";
const contest = (id: string, name: string, startsAt: number, going: Contest["going"]): Contest => ({
  id,
  platform: "codeforces",
  name,
  url: `https://codeforces.com/contest/${id}`,
  startsAt,
  durationS: 7200,
  going,
});
const stat = (s: Partial<JudgeStats> & Pick<JudgeStats, "platform" | "handle">): JudgeStats => ({
  ok: true,
  error: null,
  fetchedAt: T - 3 * 60 * MIN,
  lastGoodAt: T - 3 * 60 * MIN,
  solved: null,
  easy: null,
  medium: null,
  hard: null,
  rating: null,
  maxRating: null,
  rankLabel: null,
  contests: null,
  ...s,
});
const solve = (
  title: string,
  platform: Solve["platform"],
  source: Solve["source"],
  solvedAt: number | null,
  difficulty: string | null = null,
): Solve => ({ title, platform, source, solvedAt, difficulty, url: null });

type State = { now: number; partnerSolved: number; contests: Contest[]; due: Problem[]; gets: number };

function practice(s: State): Practice {
  const mine = [
    solve("Fence", "codeforces", "accepted", T - 30 * MIN, "1100"),
    solve("Two Sum", "leetcode", "accepted", T - 60 * MIN, "Easy"),
    solve("Chef estimate", "codechef", "estimated", T - 90 * MIN),
    solve("Notebook problem", "other", "logged", null),
  ];
  const theirs = Array.from({ length: s.partnerSolved }, (_, i) =>
    solve(`Partner pick ${i}`, "leetcode", "accepted", T),
  );
  return {
    me: {
      id: "samu",
      name: "Samarth",
      nickname: "Samu",
      today: DAY,
      now: s.now,
      timeZone: "Asia/Kolkata",
      partner: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
    },
    date: DAY,
    members: {
      samu: { target: 3, solved: 4, estimated: 1, logged: 1, solves: mine },
      sansu: { target: 3, solved: s.partnerSolved, estimated: 0, logged: 0, solves: theirs },
    },
    judges: [
      stat({
        platform: "codeforces",
        handle: "cf-samu",
        ok: false,
        error: "timeout",
        fetchedAt: T - 5 * MIN,
        solved: 80,
        rating: 1142,
        maxRating: 1210,
        rankLabel: "pupil",
        contests: 12,
      }),
      stat({ platform: "leetcode", handle: "lc-samu", solved: 140, easy: 70, medium: 60, hard: 10 }),
    ],
    contests: s.contests,
    feeds: [{ platform: "codeforces", goodAt: T - 60 * MIN, error: null }],
    due: s.due,
  };
}

const review: Problem = {
  id: 9901,
  userId: "samu",
  createdAt: T,
  title: "Review me",
  url: "",
  platform: "leetcode",
  difficulty: "easy",
  topics: [],
  notes: "",
  solvedOn: "2026-12-12",
  revisitStage: 1,
  revisitOn: DAY,
};

async function serve(page: Page, s: State) {
  await page.route(
    (url) => url.pathname === "/api/practice",
    async (route) => {
      s.gets += 1;
      await route.fulfill({ json: practice(s) });
    },
  );
}

/** Shows the page again after a pause: the countdown and the data both catch up. */
async function resume(page: Page) {
  const got = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/practice");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await got;
}

async function openAt(page: Page, s: State) {
  await page.clock.install({ time: T - 90_000 });
  await serve(page, s);
  await page.goto("/practice");
  await expect(page.getByText("Fence")).toBeVisible();
  await page.clock.pauseAt(T);
  s.now = T;
  await resume(page);
}

async function moveTo(page: Page, s: State, time: number) {
  s.now = time;
  await page.clock.setSystemTime(time);
  await resume(page);
}

function fresh(): State {
  return {
    now: T,
    partnerSolved: 0,
    contests: [
      contest("2101", "Codeforces Round 1141 (Div. 2)", T + 640 * MIN, ["sansu"]),
      contest(
        "2102",
        "Codeforces Educational Round with a very long name that has to wrap",
        T + 30 * 60 * MIN,
        [],
      ),
    ],
    due: [review],
    gets: 0,
  };
}

for (const reduced of [false, true]) {
  test.describe(reduced ? "richer practice, reduced motion" : "richer practice", () => {
    test.use({
      viewport: { width: 390, height: 664 },
      contextOptions: { reducedMotion: reduced ? "reduce" : "no-preference" },
    });

    test("counts, judges, ratings and the joint solve", async ({ page }) => {
      const s = fresh();
      await openAt(page, s);
      const card = page.getByRole("region", { name: "Today’s practice" });
      await expect(card.getByText("of 3 solved")).toBeVisible();
      await expect(card.getByText("1 estimated · 1 logged")).toBeVisible();
      await expect(card.getByText("Sansu · 0 solved")).toBeVisible();
      await expect(card.getByText(/Codeforces didn’t sync/)).toBeVisible();
      await expect(card.getByRole("status").filter({ hasText: "You both solved" })).toHaveCount(0);
      await expect(page.locator("[data-pair]")).toHaveAttribute("data-pair", "apart");

      // Two solves first, then all four; the CF rating sits by the newest rated accept.
      await expect(page.getByText("Your CF rating 1142")).toBeVisible();
      await expect(page.getByText(/cached Tue 15 Dec/)).toBeVisible();
      await expect(page.getByText("Notebook problem")).toHaveCount(0);
      await page.getByRole("button", { name: "All 4 solves" }).click();
      await expect(page.getByText("Notebook problem")).toBeVisible();
      await expect(page.getByText("Peak rating 1210 · Rank pupil · Contests 12")).toBeAttached();
      await expect(page.getByText("Solved 140", { exact: true })).toBeVisible();
      await expect(page.getByText(/Showing cached results from/)).toBeVisible();

      // A review never adds to the count.
      await page.route(
        (url) => url.pathname === `/api/problems/${review.id}/review`,
        async (route) => {
          s.due = [];
          await route.fulfill({ json: { ...review, revisitStage: 2, revisitOn: "2026-12-22" } });
        },
      );
      await page.getByRole("button", { name: "Done: Review me", exact: true }).click();
      await expect(page.getByText("Review me")).toHaveCount(0);
      await expect(card.getByText("of 3 solved")).toBeVisible();
      await expect(card.getByText("4", { exact: true })).toBeVisible();

      // Sansu's first solve arrives: the brackets meet once, only with motion allowed.
      s.partnerSolved = 1;
      await resume(page);
      await expect(card.getByRole("status").filter({ hasText: "You both solved today" })).toBeVisible();
      await expect(page.locator("[data-pair]")).toHaveAttribute("data-pair", "joint");
      await expect(page.locator("[data-pair]")).toHaveAttribute("data-motion", reduced ? "still" : "playing");
      await card.getByRole("button", { name: "See solves" }).click();
      await expect(card.getByText("Partner pick 0")).toBeVisible();
      await expect(card.getByText("You", { exact: true })).toBeVisible();

      const overflow = await page.evaluate(() => {
        const el = document.documentElement;
        return el.scrollWidth - el.clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(1);
    });

    test("countdown, saving two seats, a late join and the start", async ({ page }) => {
      const s = fresh();
      await openAt(page, s);
      const [first, second] = s.contests;
      await expect(page.getByText("in 10h 40m")).toBeVisible();
      await expect(page.getByText("Sansu is going")).toBeVisible();

      await moveTo(page, s, T + 40 * MIN);
      await expect(page.getByText("in 10h", { exact: true })).toBeVisible();

      await page.route(
        (url) => url.pathname.startsWith("/api/contests/"),
        async (route) => {
          const id = decodeURIComponent(route.request().url().split("/contests/")[1].split("/")[0]);
          if (id === second.id) return route.fulfill({ status: 409, json: { error: "conflict" } });
          const going = route.request().postDataJSON().going as boolean;
          first.going = going ? ["samu", "sansu"] : ["sansu"];
          return route.fulfill({ json: first });
        },
      );

      await page.getByRole("button", { name: `Join plan for ${first.name}` }).click();
      await expect(page.getByText("Us against the world · Both going")).toBeVisible();
      await expect(page.locator("[data-seats]")).toHaveAttribute("data-seats", reduced ? "still" : "moving");
      await expect(page.getByRole("button", { name: `Leave plan for ${first.name}` })).toBeVisible();

      const before = s.gets;
      await page.getByRole("button", { name: `Join plan for ${second.name}` }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: "This contest has already started." }),
      ).toBeVisible();
      await expect.poll(() => s.gets).toBeGreaterThan(before);

      await page.getByRole("button", { name: `Leave plan for ${first.name}` }).click();
      await expect(page.getByText("Sansu is going")).toBeVisible();

      await moveTo(page, s, first.startsAt + MIN);
      await expect(page.getByText("Started", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: `Join plan for ${first.name}` })).toHaveCount(0);
      await expect(page.getByRole("button", { name: `Join plan for ${second.name}` })).toBeVisible();
    });
  });
}

test.describe("practice with real data", () => {
  test("both people solving today shows the joint line and grouped solves", async ({
    page,
    samuApi,
    sansuApi,
  }) => {
    const today = todayInAppTz();
    const mine = uniqueTitle("Joint mine");
    const theirs = uniqueTitle("Joint theirs");
    const body = (title: string) => ({
      title,
      url: "",
      platform: "other",
      difficulty: "easy",
      topics: [],
      notes: "",
      solvedOn: today,
    });
    const headers = { origin: E2E.baseURL };
    expect((await samuApi.post("/api/problems", { headers, data: body(mine) })).status()).toBe(201);
    expect((await sansuApi.post("/api/problems", { headers, data: body(theirs) })).status()).toBe(201);

    await page.goto("/practice");
    const card = page.getByRole("region", { name: "Today’s practice" });
    await expect(card.getByRole("status").filter({ hasText: "You both solved today" })).toBeVisible();
    await card.getByRole("button", { name: "See solves" }).click();
    await expect(card.getByText(mine)).toBeVisible();
    await expect(card.getByText(theirs)).toBeVisible();
  });

  test("history reads only counts and links each day", async ({ page, samuApi }) => {
    const today = todayInAppTz();
    const res = await samuApi.get("/api/practice/history");
    expect([res.status(), res.headers()["cache-control"]]).toEqual([200, "private, no-store"]);
    const history = await res.json();
    expect(history.through).toBe(today);
    expect(history.days).toHaveLength(28);
    expect(Object.keys(history.days[27].members.samu).sort()).toEqual(["estimated", "logged", "solved"]);
    expect(JSON.stringify(history)).not.toMatch(/title|notes|url|handle/);

    let fail = true;
    await page.route(
      (url) => url.pathname === "/api/practice/history",
      async (route) => {
        if (fail) {
          fail = false;
          return route.fulfill({ status: 503, json: { error: "unavailable" } });
        }
        return route.continue();
      },
    );
    await page.goto("/practice");
    await page.getByRole("button", { name: "History" }).click();
    const sheet = page.getByRole("dialog", { name: "History" });
    await expect(sheet.getByText("Couldn’t load history.")).toBeVisible();
    await sheet.getByRole("button", { name: "Try again" }).click();
    await expect(sheet.getByText(/You practised \d of the last 7 days|A fresh week/)).toBeVisible();
    await expect(sheet.getByText(/can miss some/)).toBeVisible();
    const label = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${today}T12:00:00Z`));
    if (await sheet.getByRole("button", { name: "Show as list" }).count()) {
      await sheet.getByRole("button", { name: "Show as list" }).click();
      await sheet.getByRole("link", { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`/practice\\?date=${today}`));
    }
  });
});
