// Shared state for the judge suite: a frozen clock, signed-in people and fake judge responses.
import { readFileSync } from "node:fs";
import { a, b, setup, call, login } from "./harness";
setup();
/** The frozen clock every judge test advances by hand. */
export const clock = { now: Date.parse("2026-12-14T18:29:00Z") };
Date.now = () => clock.now;
export const first = await login(a),
  partner = await login(b);
const { getDb } = await import("../../server/db/index");
export const db = getDb();
export const fixture = (name: string) => readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
export const offline = { NODE_OPTIONS: "--import ./tests/unit/fixtures/offline.mjs" };
export const handles = (cookie: string, values: unknown, status = 200) =>
  call("handles", "PUT", cookie, values, status);
export const refresh = (force = false, status = 200) => call("sync", "POST", first, { force }, status);
export const practice = async (date: string, cookie = first) =>
  (await call("practice?date=" + date, "GET", cookie)).data;
export const today = "2026-12-15",
  prior = "2026-12-14";
export const log = (title: string, url = "", platform = "other", solvedOn = today) =>
  call(
    "problems",
    "POST",
    first,
    {
      title,
      url,
      platform,
      solvedOn,
      difficulty: "hard",
      notes: "private notes",
      topics: ["private"],
    },
    201,
  );
export const requests: string[] = [];
/** What the fake judges report: the CodeChef solve total, and whether LeetCode sends a broken profile. */
export const feed = { total: 321, bad: false };
export const fetcher: typeof fetch = async (input) => {
  const url = String(input);
  requests.push(url);
  if (url.includes("/users/"))
    return new Response(fixture("codechef-profile.html").replace("321", String(feed.total)));
  if (url.includes("username=")) {
    const data = JSON.parse(fixture("leetcode-profile.json"));
    if (feed.bad) data.data.matchedUser.submitStats.acSubmissionNum.pop();
    return Response.json(data);
  }
  if (url.includes("leetcode.com")) return new Response(fixture("leetcode-contests.json"));
  if (url.includes("contest.list")) return new Response(fixture("codeforces-contests.json"));
  if (url.includes("/list/contests")) return new Response(fixture("codechef-contests.json"));
  throw new Error("Unexpected host");
};
globalThis.fetch = fetcher;
