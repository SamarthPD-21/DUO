import type { ProblemInput } from "@/lib/types";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { partnerOf } from "@/lib/server/people";
import { createProblem, listProblems } from "@/lib/server/repos/problems";
import { canonicalProblemUrl } from "@/lib/server/dsa-solves";
import { date, oneOf, text, ValidationError } from "@/lib/server/validate";

function urlValue(value: unknown): string {
  const rawUrl = text(value, "url", 400, false);
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.href.length > 400) {
      throw new Error();
    }
    return canonicalProblemUrl(parsed.href);
  } catch {
    throw new ValidationError("Invalid url");
  }
}

function topicValues(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 30) {
    throw new ValidationError("Invalid topics");
  }
  const values: unknown[] = value;
  const topics: string[] = [];
  for (const item of values) {
    const topic = text(item, "topic", 50, false).toLowerCase();
    if (!topic) continue;
    if (topic.includes(",")) throw new ValidationError("Invalid topics");
    topics.push(topic);
  }
  const unique = [...new Set(topics)];
  if (unique.join(",").length > 200) throw new ValidationError("Invalid topics");
  return unique;
}

function inputValues(input: Record<string, unknown>): ProblemInput {
  return {
    title: text(input.title, "title", 160),
    url: urlValue(input.url),
    platform: oneOf(input.platform, "platform", ["leetcode", "codeforces", "codechef", "other"] as const),
    difficulty: oneOf(input.difficulty, "difficulty", ["easy", "medium", "hard", "unknown"] as const),
    topics: topicValues(input.topics),
    notes: text(input.notes ?? "", "notes", 4000, false),
    solvedOn: date(input.solvedOn, "solvedOn"),
  };
}

export async function GET(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const search = new URL(req.url).searchParams;
    const requestedUser = search.get("user");
    const target = requestedUser === "partner"
      ? partnerOf(user)
      : requestedUser === null
        ? user
        : (() => { throw new ValidationError("Invalid user"); })();
    const due = search.get("due");
    if (due !== null && due !== "1") throw new ValidationError("Invalid due");
    return listProblems(target, due === "1");
  });
}

export async function POST(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const problem = createProblem(user, inputValues(await body(req)));
    if (!problem) throw new HttpError(500, "internal server error");
    return problem;
  });
}
