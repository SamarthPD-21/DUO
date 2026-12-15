import { body, guardWrites, requireUser, route, json, HttpError } from "@/lib/server/http";
import { exactKeys, date, text, nullableId, int, priority, boolean } from "@/lib/server/validate";
import { createTask } from "@/lib/server/repos/tasks";
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["date", "title", "trackId", "estMinutes", "priority", "pinned"],
      ["date", "title", "trackId", "estMinutes", "priority", "pinned"],
    );
    const pinned = boolean(b.pinned, "pinned");
    const task = createTask(u, {
      date: date(b.date),
      title: text(b.title, "title", 200),
      trackId: nullableId(b.trackId, "trackId"),
      estMinutes: int(b.estMinutes, "estMinutes", 1, 1440, 25),
      priority: priority(b.priority),
      pinned,
    });
    if (!task) throw new HttpError(404, "missing");
    return json(task, 201);
  });
}
