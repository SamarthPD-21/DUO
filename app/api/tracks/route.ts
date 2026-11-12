/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, requireUser, route } from "@/lib/server/http";
import { color, text } from "@/lib/server/validate";
const shape = (r: any) => ({
  id: Number(r.id),
  userId: r.user_id,
  name: r.name,
  emoji: r.emoji,
  color: r.color,
  sort: Number(r.sort),
});
export async function GET() {
  return route(async () => {
    const u = await requireUser();
    return (getDb().prepare(
      "SELECT * FROM tracks WHERE user_id=? ORDER BY sort,id",
    ).all(u) as any[]).map(shape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(), b = await body(req);
    const name = text(b.name, "name", 80),
      emoji = text(b.emoji, "emoji", 16),
      c = color(b.color);
    const sort = Number(
      (getDb().prepare(
        "SELECT COALESCE(MAX(sort),-1)+1 n FROM tracks WHERE user_id=?",
      ).get(u) as any).n,
    );
    const id = Number(
      getDb().prepare(
        "INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)",
      ).run(u, name, emoji, c, sort).lastInsertRowid,
    );
    return shape(
      getDb().prepare("SELECT * FROM tracks WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
