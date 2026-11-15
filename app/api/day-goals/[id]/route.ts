import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, idParam, int, nullableId, text } from "@/lib/server/validate";
import { deleteDayGoal, updateDayGoal, type DayGoalPatch } from "@/lib/server/repos/dayGoals";

export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    const id = idParam((await params).id);
    const input = await body(req);
    const patch: DayGoalPatch = {};
    if (input.title !== undefined) patch.title = text(input.title, "title", 120);
    if (input.done !== undefined) patch.done = boolean(input.done, "done");
    if (input.trackId !== undefined) patch.trackId = nullableId(input.trackId, "trackId");
    if (input.sort !== undefined) patch.sort = int(input.sort, "sort", 0, 100000);
    const goal = updateDayGoal(user, id, patch);
    if (!goal) throw new HttpError(404, "not found");
    return goal;
  });
}

export async function DELETE(_req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    if (!deleteDayGoal(user, idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
