import type { IdParams } from "@/lib/server/validate";
import type { ProblemPatch } from "@/lib/types";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { deleteProblem, updateProblem } from "@/lib/server/repos/problems";
import { canonicalProblemUrl } from "@/lib/server/dsa-solves";
import { date, idParam, oneOf, text, ValidationError } from "@/lib/server/validate";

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

export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    const id = idParam((await params).id);
    const input = await body(req);
    const patch: ProblemPatch = {};
    if (input.title !== undefined) patch.title = text(input.title, "title", 160);
    if (input.url !== undefined) patch.url = urlValue(input.url);
    if (input.platform !== undefined) {
      patch.platform = oneOf(input.platform, "platform", ["leetcode", "codeforces", "codechef", "other"] as const);
    }
    if (input.difficulty !== undefined) {
      patch.difficulty = oneOf(input.difficulty, "difficulty", ["easy", "medium", "hard", "unknown"] as const);
    }
    if (input.topics !== undefined) patch.topics = topicValues(input.topics);
    if (input.notes !== undefined) patch.notes = text(input.notes, "notes", 4000, false);
    if (input.solvedOn !== undefined) patch.solvedOn = date(input.solvedOn, "solvedOn");
    if (input.revise !== undefined) patch.revise = oneOf(input.revise, "revise", ["done", "again"] as const);
    const problem = updateProblem(user, id, patch);
    if (!problem) throw new HttpError(404, "not found");
    return problem;
  });
}

export async function DELETE(_req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    if (!deleteProblem(user, idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
