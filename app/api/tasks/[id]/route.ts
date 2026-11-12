/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, date, int, nullableId, text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    id: string;
  }>;
};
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
const idOf = (s: string) => /^\d+$/.test(s) ? Number(s) : 0;
export async function PATCH(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      b = await body(req);
    if (
      !getDb().prepare("SELECT id FROM tasks WHERE id=? AND user_id=?").get(
        id,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const updates: Array<[
      string,
      unknown,
    ]> = [];
    if (b.title !== undefined) {
      updates.push(["title", text(b.title, "title", 200)]);
    }
    if (b.done !== undefined) {
      const done = boolean(b.done, "done");
      updates.push(["done", done ? 1 : 0], [
        "done_at",
        done ? Date.now() : null,
      ]);
    }
    if (b.trackId !== undefined) {
      const t = nullableId(b.trackId, "trackId");
      if (
        t !== null &&
        !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
          t,
          u,
        )
      ) {
        throw new HttpError(404, "not found");
      }
      updates.push(["track_id", t]);
    }
    if (b.estMinutes !== undefined) {
      updates.push(["est_minutes", int(b.estMinutes, "estMinutes", 1, 1440)]);
    }
    if (b.priority !== undefined) {
      updates.push(["priority", int(b.priority, "priority", 1, 3)]);
    }
    if (b.date !== undefined) {
      updates.push(["date", date(b.date)]);
    }
    if (updates.length) {
      getDb().prepare(
        `UPDATE tasks SET ${
          updates.map((x) => `${x[0]}=?`).join(",")
        } WHERE id=? AND user_id=?`,
      ).run(...updates.map((x) => x[1]), id, u);
    }
    return shape(
      getDb().prepare("SELECT * FROM tasks WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
export async function DELETE(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(), id = idOf((await params).id);
    const x = getDb().prepare("DELETE FROM tasks WHERE id=? AND user_id=?").run(
      id,
      u,
    );
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
