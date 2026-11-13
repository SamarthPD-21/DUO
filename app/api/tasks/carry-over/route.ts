import { body, requireUser, route } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
import { moveUndoneTasks } from "@/lib/server/repos/tasks";
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      from = date(b.from, "from"),
      to = date(b.to, "to");
    return { moved: moveUndoneTasks(u, from, to) };
  });
}
