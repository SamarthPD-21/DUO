/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    id: string;
  }>;
};
export async function POST(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      gid = Number((await params).id),
      b = await body(req);
    if (
      !Number.isInteger(gid) ||
      !getDb().prepare("SELECT id FROM goals WHERE id=? AND user_id=?").get(
        gid,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const title = text(b.title, "title", 200),
      sort = Number(
        (getDb().prepare(
          "SELECT COALESCE(MAX(sort),-1)+1 n FROM milestones WHERE goal_id=?",
        ).get(gid) as any).n,
      ),
      id = Number(
        getDb().prepare(
          "INSERT INTO milestones(goal_id,title,sort) VALUES(?,?,?)",
        ).run(gid, title, sort).lastInsertRowid,
      );
    const m = getDb().prepare("SELECT * FROM milestones WHERE id=?").get(
      id,
    ) as any;
    return {
      id: Number(m.id),
      goalId: Number(m.goal_id),
      title: m.title,
      done: !!m.done,
      sort: Number(m.sort),
    };
  });
}
