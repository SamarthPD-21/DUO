/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    id: string;
  }>;
};
const idOf = (s: string) => /^\d+$/.test(s) ? Number(s) : 0;
const shape = (m: any) => ({
  id: Number(m.id),
  goalId: Number(m.goal_id),
  title: m.title,
  done: !!m.done,
  sort: Number(m.sort),
});
export async function PATCH(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      b = await body(req);
    const m = getDb().prepare(
      "SELECT m.* FROM milestones m JOIN goals g ON g.id=m.goal_id WHERE m.id=? AND g.user_id=?",
    ).get(id, u) as any;
    if (!m) {
      throw new HttpError(404, "not found");
    }
    if (b.title !== undefined) {
      getDb().prepare(
        "UPDATE milestones SET title=? WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)",
      ).run(text(b.title, "title", 200), id, u);
    }
    if (b.done !== undefined) {
      if (typeof b.done !== "boolean") {
        throw new HttpError(400, "Invalid done");
      }
      getDb().prepare(
        "UPDATE milestones SET done=? WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)",
      ).run(b.done ? 1 : 0, id, u);
    }
    return shape(
      getDb().prepare("SELECT * FROM milestones WHERE id=?").get(id),
    );
  });
}
export async function DELETE(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      x = getDb().prepare(
        "DELETE FROM milestones WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)",
      ).run(id, u);
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
