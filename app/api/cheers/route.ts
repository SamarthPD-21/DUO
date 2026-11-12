/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, requireUser, route } from "@/lib/server/http";
import { text } from "@/lib/server/validate";
import type { UserId } from "@/lib/types";
const shape = (r: any) => ({
  id: Number(r.id),
  fromUser: r.from_user as UserId,
  toUser: r.to_user as UserId,
  message: r.message,
  createdAt: Number(r.created_at),
  seen: !!r.seen,
});
export async function GET() {
  return route(async () => {
    const u = await requireUser();
    return (getDb().prepare(
      "SELECT * FROM cheers WHERE to_user=? ORDER BY created_at DESC,id DESC LIMIT 20",
    ).all(u) as any[]).map(shape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      message = text(b.message, "message", 280),
      to = u === "samu" ? "sansu" : "samu",
      id = Number(
        getDb().prepare(
          "INSERT INTO cheers(from_user,to_user,message,created_at) VALUES(?,?,?,?)",
        ).run(u, to, message, Date.now()).lastInsertRowid,
      );
    return shape(getDb().prepare("SELECT * FROM cheers WHERE id=?").get(id));
  });
}
