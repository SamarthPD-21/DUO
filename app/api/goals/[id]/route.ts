import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { date, idParam, nullableId, oneOf, text } from "@/lib/server/validate";
import { deleteGoal, updateGoal, type GoalPatch } from "@/lib/server/repos/goals";
export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(),
      id = idParam((await params).id),
      b = await body(req);
    const patch: GoalPatch = {};
    if (b.title !== undefined) {
      patch.title = text(b.title, "title", 200);
    }
    if (b.description !== undefined) {
      patch.description = text(b.description, "description", 2000, false);
    }
    if (b.trackId !== undefined) {
      patch.trackId = nullableId(b.trackId, "trackId");
    }
    if (b.targetDate !== undefined) {
      patch.targetDate = b.targetDate === null || b.targetDate === "" ? null : date(b.targetDate, "targetDate");
    }
    if (b.status !== undefined) {
      patch.status = oneOf(b.status, "status", ["active", "done"] as const);
    }
    const goal = updateGoal(u, id, patch);
    if (!goal) throw new HttpError(404, "not found");
    return goal;
  });
}
export async function DELETE(_r: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(), id = idParam((await params).id);
    if (!deleteGoal(u, id)) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
