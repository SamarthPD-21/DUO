import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text, date, oneOf, boolean } from "@/lib/server/validate";
import { listDeadlines, createDeadline } from "@/lib/server/repos/deadlines";
export async function GET(request: Request) {
  return route(async () => {
    await requireUser(request);
    return listDeadlines();
  });
}
export async function POST(request: Request) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["title", "date", "who", "note", "isEstimate"],
      ["title", "date", "who", "note", "isEstimate"],
    );
    return json(
      createDeadline({
        title: text(b.title, "title", 200),
        date: date(b.date),
        who: oneOf(b.who, "who", ["samu", "sansu", "both"]),
        note: text(b.note, "note", 2000, false),
        isEstimate: boolean(b.isEstimate, "isEstimate"),
      }),
      201,
    );
  });
}
