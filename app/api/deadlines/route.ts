import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, date, oneOf, text } from "@/lib/server/validate";
import { createDeadline, listDeadlines } from "@/lib/server/repos/deadlines";
export async function GET() {
  return route(async () => {
    await requireUser();
    return listDeadlines();
  });
}
export async function POST(req: Request) {
  return route(async () => {
    await requireUser();
    const b = await body(req),
      title = text(b.title, "title", 200),
      d = date(b.date),
      who = oneOf(b.who, "who", ["samu", "sansu", "both"] as const),
      note = text(b.note ?? "", "note", 2000, false);
    const estimate = b.isEstimate === undefined
      ? false
      : boolean(b.isEstimate, "isEstimate");
    const deadline = createDeadline({ title, date: d, who, note, isEstimate: estimate });
    if (!deadline) throw new HttpError(500, "internal server error");
    return deadline;
  });
}
