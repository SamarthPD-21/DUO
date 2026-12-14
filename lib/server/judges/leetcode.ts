import type { JudgeSnapshot, JudgeFetcher } from "./types";
import {
  array,
  finite,
  fetchOptions,
  record,
  requireOk,
  requireRecord,
  responseJson,
  string,
} from "./types";

const ENDPOINT = "https://leetcode.com/graphql";
const QUERY = `query userData($username: String!, $limit: Int!) {
  recentAcSubmissionList(username: $username, limit: $limit) {
    title titleSlug timestamp
  }
  matchedUser(username: $username) {
    submitStats { acSubmissionNum { difficulty count } }
    profile { ranking }
    userContestRanking { rating attendedContestsCount }
  }
}`;

export function parseLeetCode(value: unknown): JudgeSnapshot {
  const root = requireRecord(value, "LeetCode");
  if (array(root.errors).length > 0) throw new Error("LeetCode GraphQL returned errors");
  const data = record(root.data);
  const profile = record(data?.matchedUser);
  if (!profile) throw new Error("LeetCode profile was not found");

  const submitStats = record(profile.submitStats);
  if (!Array.isArray(submitStats?.acSubmissionNum)) {
    throw new Error("LeetCode response did not contain accepted-submission counts");
  }
  const counts = array(submitStats?.acSubmissionNum)
    .map(record)
    .filter((entry): entry is Record<string, unknown> => entry !== null);
  const countFor = (difficulty: string) =>
    finite(counts.find((entry) => entry.difficulty === difficulty)?.count);
  const easy = countFor("Easy");
  const medium = countFor("Medium");
  const hard = countFor("Hard");
  const allCount = countFor("All");
  const solved = allCount ?? [easy, medium, hard].reduce<number>(
    (total, count) => total + (count ?? 0),
    0,
  );
  const contestRanking = record(profile.userContestRanking);
  const rawProfile = record(profile.profile);
  const solves = array(data?.recentAcSubmissionList).flatMap((raw): JudgeSnapshot["solves"] => {
    const submission = record(raw);
    const title = string(submission?.title);
    const slug = string(submission?.titleSlug);
    const timestamp = finite(submission?.timestamp);
    if (!title || !slug || timestamp === null) return [];
    return [{
      key: slug,
      title,
      url: `https://leetcode.com/problems/${encodeURIComponent(slug)}/`,
      difficulty: null,
      solvedAt: timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp,
    }];
  });
  return {
    platform: "leetcode",
    solved,
    easy,
    medium,
    hard,
    rating: finite(contestRanking?.rating),
    maxRating: null,
    rankLabel: finite(rawProfile?.ranking)?.toString() ?? null,
    contests: finite(contestRanking?.attendedContestsCount),
    solves,
  };
}

export async function fetchLeetCode(
  handle: string,
  fetcher: JudgeFetcher = fetch,
): Promise<JudgeSnapshot> {
  const response = await fetcher(`${ENDPOINT}?username=${encodeURIComponent(handle)}`, {
    ...fetchOptions(),
    method: "POST",
    headers: {
      "User-Agent": "DUO-planner",
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: QUERY, variables: { username: handle, limit: 20 } }),
  });
  requireOk(response, "LeetCode");
  return parseLeetCode(await responseJson(response, "LeetCode"));
}
