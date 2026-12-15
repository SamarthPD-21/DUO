import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, nullableId, date, oneOf } from "@/lib/server/validate";
import { updateGoal, deleteGoal } from "@/lib/server/repos/goals";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["title", "description", "trackId", "targetDate", "status"]);
    const patch: Record<string, unknown> = { ...b };
    if (b.title !== undefined) patch.title = text(b.title, "title", 200);
    if (b.description !== undefined) patch.description = text(b.description, "description", 2000, false);
    if (b.trackId !== undefined) patch.trackId = nullableId(b.trackId, "trackId");
    if (b.targetDate !== undefined)
      patch.targetDate = b.targetDate == null ? null : date(b.targetDate, "targetDate");
    if (b.status !== undefined) patch.status = oneOf(b.status, "status", ["active", "done"]);
    const g = updateGoal(u, idParam(id), patch);
    if (!g) throw new HttpError(404, "missing");
    return g;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteGoal(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
