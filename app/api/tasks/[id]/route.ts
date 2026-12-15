import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import {
  exactKeys,
  idParam,
  date,
  text,
  nullableId,
  int,
  priority,
  boolean,
} from "@/lib/server/validate";
import { updateTask, deleteTask } from "@/lib/server/repos/tasks";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["date", "title", "trackId", "estMinutes", "priority", "pinned", "done"]);
    if (!Object.keys(b).length) throw new Error("invalid");
    const patch: Partial<{
      date: string;
      title: string;
      trackId: number | null;
      estMinutes: number;
      priority: 1 | 2 | 3;
      pinned: boolean;
      done: boolean;
    }> = {};
    if (b.date !== undefined) patch.date = date(b.date);
    if (b.title !== undefined) patch.title = text(b.title, "title", 200);
    if (b.trackId !== undefined) patch.trackId = nullableId(b.trackId, "trackId");
    if (b.estMinutes !== undefined) patch.estMinutes = int(b.estMinutes, "estMinutes", 1, 1440);
    if (b.priority !== undefined) patch.priority = priority(b.priority);
    if (b.pinned !== undefined) patch.pinned = boolean(b.pinned, "pinned");
    if (b.done !== undefined) patch.done = boolean(b.done, "done");
    const r = updateTask(u, idParam(id), patch);
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteTask(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
