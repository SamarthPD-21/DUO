import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, int, nullableId, priority, text } from "@/lib/server/validate";
import { createTask, listTasks } from "@/lib/server/repos/tasks";
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      d = date(new URL(req.url).searchParams.get("date"));
    return listTasks(u, d);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      d = date(b.date),
      title = text(b.title, "title", 200),
      track = nullableId(b.trackId, "trackId"),
      est = int(b.estMinutes, "estMinutes", 1, 1440, 25),
      taskPriority = priority(b.priority);
    const task = createTask(u, { date: d, title, trackId: track, estMinutes: est, priority: taskPriority });
    if (!task) throw new HttpError(404, "not found");
    return task;
  });
}
