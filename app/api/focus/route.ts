import { listFocusSessions, createFocusSession } from "@/lib/server/repos/focus";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, int, nullableId, text } from "@/lib/server/validate";
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser();
    const d = date(new URL(req.url).searchParams.get("date"));
    return listFocusSessions(u, d);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser();
    const b = await body(req);
    const d = date(b.date);
    const minutes = int(b.minutes, "minutes", 1, 1440);
    const track = nullableId(b.trackId, "trackId");
    const task = nullableId(b.taskId, "taskId");
    const note = text(b.note ?? "", "note", 1000, false);
    const session = createFocusSession(u, {
      date: d,
      minutes,
      trackId: track,
      taskId: task,
      note,
    });
    if (!session) throw new HttpError(404, "not found");
    return session;
  });
}
