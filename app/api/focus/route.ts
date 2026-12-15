import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, pastDate, text, nullableId, int, uuidV4 } from "@/lib/server/validate";
import { createFocus } from "@/lib/server/repos/focus";
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["date", "trackId", "taskId", "minutes", "note", "requestId"],
      ["date", "trackId", "taskId", "minutes", "note", "requestId"],
    );
    const requestId = uuidV4(b.requestId);
    const r = createFocus(u, {
      date: pastDate(b.date),
      trackId: nullableId(b.trackId, "trackId"),
      taskId: nullableId(b.taskId, "taskId"),
      minutes: int(b.minutes, "minutes", 1, 1440),
      note: text(b.note, "note", 1000, false),
      requestId,
    });
    if (!r) throw new Error("missing");
    return json(r.focus, r.status);
  });
}
