/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { color, text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    id: string;
  }>;
};
const idOf = (s: string) => /^\d+$/.test(s) ? Number(s) : 0;
const shape = (r: any) => ({
  id: Number(r.id),
  userId: r.user_id,
  name: r.name,
  emoji: r.emoji,
  color: r.color,
  sort: Number(r.sort),
});
export async function PATCH(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = idOf((await params).id),
      b = await body(req);
    if (
      !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
        id,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const fields: {
      col: string;
      val: unknown;
    }[] = [];
    if (b.name !== undefined) {
      fields.push({ col: "name", val: text(b.name, "name", 80) });
    }
    if (b.emoji !== undefined) {
      fields.push({ col: "emoji", val: text(b.emoji, "emoji", 16) });
    }
    if (b.color !== undefined) {
      fields.push({ col: "color", val: color(b.color) });
    }
    if (fields.length) {
      getDb().prepare(
        `UPDATE tracks SET ${
          fields.map((f) => `${f.col}=?`).join(",")
        } WHERE id=? AND user_id=?`,
      ).run(...fields.map((f) => f.val), id, u);
    }
    return shape(
      getDb().prepare("SELECT * FROM tracks WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
export async function DELETE(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(), id = idOf((await params).id);
    const x = getDb().prepare("DELETE FROM tracks WHERE id=? AND user_id=?")
      .run(id, u);
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
