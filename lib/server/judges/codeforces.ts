import type { JudgeSnapshot } from "./types";
import {
  array,
  finite,
  fetchOptions,
  record,
  requireOk,
  requireRecord,
  responseJson,
  string,
  type JudgeFetcher,
  type Wait,
} from "./types";

const API = "https://codeforces.com/api";

export function parseCodeforces(
  userInfoValue: unknown,
  ratingValue: unknown,
  statusValue: unknown,
): JudgeSnapshot {
  const userInfo = requireRecord(userInfoValue, "Codeforces user.info");
  const ratings = requireRecord(ratingValue, "Codeforces user.rating");
  const status = requireRecord(statusValue, "Codeforces user.status");
  if (userInfo.status !== "OK" || ratings.status !== "OK" || status.status !== "OK") {
    throw new Error("Codeforces API returned a failure status");
  }
  if (!Array.isArray(userInfo.result) || !Array.isArray(ratings.result) ||
      !Array.isArray(status.result)) {
    throw new Error("Codeforces API response shape was invalid");
  }
  const user = record(array(userInfo.result)[0]);
  if (!user) throw new Error("Codeforces user was not found");
  const history = array(ratings.result);
  const latest = record(history.at(-1));
  const solvesByKey = new Map<string, JudgeSnapshot["solves"][number]>();
  for (const raw of array(status.result)) {
    const submission = record(raw);
    if (!submission || submission.verdict !== "OK") continue;
    const problem = record(submission.problem);
    const contestId = finite(submission.contestId);
    const index = string(problem?.index);
    const title = string(problem?.name);
    const submittedAt = finite(submission.creationTimeSeconds);
    if (contestId === null || !index || !title || submittedAt === null) continue;
    const key = `${contestId}${index}`;
    if (!solvesByKey.has(key)) {
      solvesByKey.set(key, {
        key,
        title,
        url: `https://codeforces.com/problemset/problem/${contestId}/${encodeURIComponent(index)}`,
        difficulty: finite(problem?.rating)?.toString() ?? null,
        solvedAt: submittedAt * 1000,
      });
    }
  }
  const solves = [...solvesByKey.values()];
  return {
    platform: "codeforces",
    solved: solves.length,
    easy: null,
    medium: null,
    hard: null,
    rating: finite(latest?.newRating) ?? finite(user.rating),
    maxRating: finite(user.maxRating),
    rankLabel: string(user.rank),
    contests: history.length,
    solves,
  };
}

async function getJson(url: string, fetcher: JudgeFetcher): Promise<unknown> {
  const response = await fetcher(url, fetchOptions());
  requireOk(response, "Codeforces");
  return responseJson(response, "Codeforces");
}

const wait: Wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function fetchCodeforces(
  handle: string,
  fetcher: JudgeFetcher = fetch,
  pause: Wait = wait,
): Promise<JudgeSnapshot> {
  const encoded = encodeURIComponent(handle);
  const userInfo = await getJson(`${API}/user.info?handles=${encoded}`, fetcher);
  await pause(2_000);
  const ratings = await getJson(`${API}/user.rating?handle=${encoded}`, fetcher);
  await pause(2_000);
  const status = await getJson(`${API}/user.status?handle=${encoded}&from=1&count=100`, fetcher);
  return parseCodeforces(userInfo, ratings, status);
}
