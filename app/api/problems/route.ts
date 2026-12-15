import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { cursor, exactKeys, text, url, oneOf, pastDate, parseTopics } from "@/lib/server/validate";
import { listProblems, createProblem } from "@/lib/server/repos/problems";
export async function GET(request: Request) {
  return route(async () => {
    const u = await requireUser(request, true);
    return listProblems(u, cursor(request));
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["title", "url", "platform", "difficulty", "topics", "notes", "solvedOn"],
      ["title", "url", "platform", "difficulty", "topics", "notes", "solvedOn"],
    );
    const topics = parseTopics(b.topics);
    const r = createProblem(u, {
      title: text(b.title, "title", 160),
      url: url(b.url) ?? "",
      platform: oneOf<"leetcode" | "codeforces" | "codechef" | "other">(b.platform, "platform", [
        "leetcode",
        "codeforces",
        "codechef",
        "other",
      ]),
      difficulty: oneOf<"easy" | "medium" | "hard" | "unknown">(b.difficulty, "difficulty", [
        "easy",
        "medium",
        "hard",
        "unknown",
      ]),
      topics,
      notes: text(b.notes, "notes", 4000, false),
      solvedOn: pastDate(b.solvedOn, "solvedOn"),
    });
    if (!r) throw new Error("conflict");
    return json(r, 201);
  });
}
