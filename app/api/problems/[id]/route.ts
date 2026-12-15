import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, url, oneOf, pastDate, parseTopics } from "@/lib/server/validate";
import { updateProblem, deleteProblem } from "@/lib/server/repos/problems";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["title", "url", "platform", "difficulty", "topics", "notes", "solvedOn"]);
    const p: Parameters<typeof updateProblem>[2] = {};
    if (b.title !== undefined) p.title = text(b.title, "title", 160);
    if (b.url !== undefined) p.url = url(b.url) ?? "";
    if (b.platform !== undefined)
      p.platform = oneOf<"leetcode" | "codeforces" | "codechef" | "other">(b.platform, "platform", [
        "leetcode",
        "codeforces",
        "codechef",
        "other",
      ]);
    if (b.difficulty !== undefined)
      p.difficulty = oneOf<"easy" | "medium" | "hard" | "unknown">(b.difficulty, "difficulty", [
        "easy",
        "medium",
        "hard",
        "unknown",
      ]);
    if (b.topics !== undefined) p.topics = parseTopics(b.topics);
    if (b.notes !== undefined) p.notes = text(b.notes, "notes", 4000, false);
    if (b.solvedOn !== undefined) p.solvedOn = pastDate(b.solvedOn, "solvedOn");
    const r = updateProblem(u, idParam((await params).id), p);
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    if (!deleteProblem(u, idParam((await params).id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
