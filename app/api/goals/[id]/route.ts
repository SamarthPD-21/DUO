import { getDb } from "@/lib/server/db";
import { goalShape } from "../route";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, nullableId, oneOf, text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    id: string;
  }>;
};
const idOf = (s: string) => /^\d+$/.test(s) ? Number(s) : 0;
export async function PATCH(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      b = await body(req);
    if (
      !getDb().prepare("SELECT id FROM goals WHERE id=? AND user_id=?").get(
        id,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const x: Array<[
      string,
      unknown,
    ]> = [];
    if (b.title !== undefined) {
      x.push(["title", text(b.title, "title", 200)]);
    }
    if (b.description !== undefined) {
      x.push(["description", text(b.description, "description", 2000, false)]);
    }
    if (b.trackId !== undefined) {
      const track = nullableId(b.trackId, "trackId");
      if (
        track !== null &&
        !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
          track,
          u,
        )
      ) {
        throw new HttpError(404, "not found");
      }
      x.push(["track_id", track]);
    }
    if (b.targetDate !== undefined) {
      x.push([
        "target_date",
        b.targetDate === null || b.targetDate === ""
          ? null
          : date(b.targetDate, "targetDate"),
      ]);
    }
    if (b.status !== undefined) {
      x.push([
        "status",
        oneOf(b.status, "status", ["active", "done"] as const),
      ]);
    }
    if (x.length) {
      getDb().prepare(
        `UPDATE goals SET ${
          x.map((y) => `${y[0]}=?`).join(",")
        } WHERE id=? AND user_id=?`,
      ).run(...x.map((y) => y[1]), id, u);
    }
    return goalShape(
      getDb().prepare("SELECT * FROM goals WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
export async function DELETE(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      x = getDb().prepare("DELETE FROM goals WHERE id=? AND user_id=?").run(
        id,
        u,
      );
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
