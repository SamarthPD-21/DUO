import { codeforcesJson } from "../../server/practice/judges/codeforces";
import { timeZone } from "../../server/config";
import { parseCodeforcesActivity, parseLeetCodeActivity } from "../../server/practice/judges/activity";
import { fetchOptions, requireOk, responseJson, type JudgeFetcher } from "../../server/practice/judges/types";
import type { UserId } from "../../shared/types";
import type {
  CodeChefResult,
  CodeforcesResult,
  Handles,
  IsolatedResult,
  LeetCodeResult,
  PersonResult,
} from "./types";

const NAMES: Record<UserId, string> = { samu: "Samu", sansu: "Sansu" };
const CODEFORCES_API = "https://codeforces.com/api";
const LEETCODE_API = "https://leetcode.com/graphql";

export function briefError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Request failed";
  return message.replace(/\s+/g, " ").slice(0, 180);
}

async function codeforcesActivity(
  handle: string,
  date: string,
  fetcher: JudgeFetcher,
): Promise<{ submissions: number; accepted: number }> {
  const url = `${CODEFORCES_API}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=200`;
  const value = await codeforcesJson(url, fetcher);
  return parseCodeforcesActivity(value, date, timeZone());
}

async function leetCodeActivity(
  handle: string,
  date: string,
  fetcher: JudgeFetcher,
): Promise<{ submissions: number; accepted: number }> {
  const query = `query activity($username: String!, $year: Int!, $limit: Int!) {
    matchedUser(username: $username) {
      userCalendar(year: $year) { submissionCalendar }
    }
    recentAcSubmissionList(username: $username, limit: $limit) {
      title titleSlug timestamp
    }
  }`;
  const response = await fetcher(LEETCODE_API, {
    ...fetchOptions(),
    method: "POST",
    headers: {
      "User-Agent": "DUO-planner",
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: { username: handle, year: Number(date.slice(0, 4)), limit: 20 },
    }),
  });
  requireOk(response, "LeetCode");
  return parseLeetCodeActivity(await responseJson(response, "LeetCode"), date, timeZone());
}

function noResult<T>(): IsolatedResult<T> {
  return {};
}

async function isolated<T>(operation: () => Promise<T>): Promise<IsolatedResult<T>> {
  try {
    return { value: await operation() };
  } catch (error) {
    return { error: briefError(error) };
  }
}

export async function checkPerson(
  user: UserId,
  date: string,
  handles: Handles,
  codechefCounts: Record<UserId, number>,
  fetcher: JudgeFetcher,
): Promise<PersonResult> {
  const codeforcesHandle = handles[user].codeforces ?? null;
  const leetcodeHandle = handles[user].leetcode ?? null;
  const codechefHandle = handles[user].codechef ?? null;
  const [codeforces, leetcode] = await Promise.all([
    codeforcesHandle
      ? isolated(() => codeforcesActivity(codeforcesHandle, date, fetcher))
      : Promise.resolve(noResult<{ submissions: number; accepted: number }>()),
    leetcodeHandle
      ? isolated(() => leetCodeActivity(leetcodeHandle, date, fetcher))
      : Promise.resolve(noResult<{ submissions: number; accepted: number }>()),
  ]);
  const cfResult: CodeforcesResult = {
    handle: codeforcesHandle,
    ...(codeforces.value ? codeforces.value : {}),
    ...(codeforces.error ? { error: codeforces.error } : {}),
  };
  const lcResult: LeetCodeResult = {
    handle: leetcodeHandle,
    ...(leetcode.value ? leetcode.value : {}),
    ...(leetcode.error ? { error: leetcode.error } : {}),
  };
  const codechef: CodeChefResult = { handle: codechefHandle, solves: codechefCounts[user] };
  const submitted =
    (cfResult.submissions ?? 0) > 0 ||
    (lcResult.submissions ?? 0) > 0 ||
    (lcResult.accepted ?? 0) > 0 ||
    codechef.solves > 0;
  return { user, name: NAMES[user], submitted, codeforces: cfResult, leetcode: lcResult, codechef };
}
