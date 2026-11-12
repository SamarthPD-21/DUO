import { getDb } from "@/lib/server/db";
import { body, requireUser, route } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      from = date(b.from, "from"),
      to = date(b.to, "to");
    const result = getDb().prepare(
      "UPDATE tasks SET date=? WHERE user_id=? AND date=? AND done=0",
    ).run(to, u, from);
    return { moved: Number(result.changes) };
  });
}
