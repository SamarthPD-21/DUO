/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, int, nullableId, text } from "@/lib/server/validate";
const shape = (r: any) => ({
  id: Number(r.id),
  userId: r.user_id,
  date: r.date,
  title: r.title,
  trackId: r.track_id === null ? null : Number(r.track_id),
  estMinutes: Number(r.est_minutes),
  priority: Number(r.priority) as 1 | 2 | 3,
  done: !!r.done,
  doneAt: r.done_at === null ? null : Number(r.done_at),
  createdAt: Number(r.created_at),
});
function ownedTrack(id: number | null, u: string) {
  if (
    id !== null &&
    !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
      id,
      u,
    )
  ) {
    throw new HttpError(404, "not found");
  }
}
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      d = date(new URL(req.url).searchParams.get("date"));
    return (getDb().prepare(
      "SELECT * FROM tasks WHERE user_id=? AND date=? ORDER BY priority,id",
    ).all(u, d) as any[]).map(shape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      d = date(b.date),
      title = text(b.title, "title", 200),
      track = nullableId(b.trackId, "trackId"),
      est = int(b.estMinutes, "estMinutes", 1, 1440, 25),
      priority = int(b.priority, "priority", 1, 3, 2);
    ownedTrack(track, u);
    const now = Date.now(),
      id = Number(
        getDb().prepare(
          "INSERT INTO tasks(user_id,date,title,track_id,est_minutes,priority,created_at) VALUES(?,?,?,?,?,?,?)",
        ).run(u, d, title, track, est, priority, now).lastInsertRowid,
      );
    return shape(
      getDb().prepare("SELECT * FROM tasks WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
