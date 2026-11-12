/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, int, nullableId, text } from "@/lib/server/validate";
const shape = (r: any) => ({
  id: Number(r.id),
  userId: r.user_id,
  date: r.date,
  minutes: Number(r.minutes),
  trackId: r.track_id === null ? null : Number(r.track_id),
  taskId: r.task_id === null ? null : Number(r.task_id),
  note: r.note,
  createdAt: Number(r.created_at),
});
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      d = date(new URL(req.url).searchParams.get("date"));
    return (getDb().prepare(
      "SELECT * FROM focus_sessions WHERE user_id=? AND date=? ORDER BY created_at DESC",
    ).all(u, d) as any[]).map(shape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      d = date(b.date),
      minutes = int(b.minutes, "minutes", 1, 1440),
      track = nullableId(b.trackId, "trackId"),
      task = nullableId(b.taskId, "taskId"),
      note = text(b.note ?? "", "note", 1000, false);
    if (
      track !== null &&
      !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
        track,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    if (
      task !== null &&
      !getDb().prepare("SELECT id FROM tasks WHERE id=? AND user_id=?").get(
        task,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const id = Number(
      getDb().prepare(
        "INSERT INTO focus_sessions(user_id,track_id,task_id,date,minutes,note,created_at) VALUES(?,?,?,?,?,?,?)",
      ).run(u, track, task, d, minutes, note, Date.now()).lastInsertRowid,
    );
    return shape(
      getDb().prepare("SELECT * FROM focus_sessions WHERE id=? AND user_id=?")
        .get(id, u),
    );
  });
}
