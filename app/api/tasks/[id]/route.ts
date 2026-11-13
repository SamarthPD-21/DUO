import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, date, idParam, int, nullableId, priority, text } from "@/lib/server/validate";
import { deleteTask, updateTask, type TaskPatch } from "@/lib/server/repos/tasks";
export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(),
      id = idParam((await params).id),
      b = await body(req);
    const patch: TaskPatch = {};
    if (b.title !== undefined) {
      patch.title = text(b.title, "title", 200);
    }
    if (b.done !== undefined) {
      const done = boolean(b.done, "done");
      patch.done = done;
      patch.doneAt = done ? Date.now() : null;
    }
    if (b.trackId !== undefined) {
      patch.trackId = nullableId(b.trackId, "trackId");
    }
    if (b.estMinutes !== undefined) {
      patch.estMinutes = int(b.estMinutes, "estMinutes", 1, 1440);
    }
    if (b.priority !== undefined) {
      patch.priority = priority(b.priority);
    }
    if (b.date !== undefined) {
      patch.date = date(b.date);
    }
    const task = updateTask(u, id, patch);
    if (!task) throw new HttpError(404, "not found");
    return task;
  });
}
export async function DELETE(_r: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(), id = idParam((await params).id);
    if (!deleteTask(u, id)) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
