import { getDb } from "@/lib/server/db";
import { HttpError, requireUser, route } from "@/lib/server/http";
type C = {
  params: Promise<{
    id: string;
  }>;
};
export async function POST(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      id = Number((await params).id),
      x = getDb().prepare("UPDATE cheers SET seen=1 WHERE id=? AND to_user=?")
        .run(id, u);
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
