import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, idParam, text } from "@/lib/server/validate";
import { deleteMilestone, updateMilestone } from "@/lib/server/repos/milestones";
export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(),
      id = idParam((await params).id),
      b = await body(req);
    const title = b.title === undefined ? undefined : text(b.title, "title", 200);
    const done = b.done === undefined ? undefined : boolean(b.done, "done");
    const updated = updateMilestone(u, id, { title, done });
    if (!updated) throw new HttpError(404, "not found");
    return updated;
  });
}
export async function DELETE(_r: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(), id = idParam((await params).id);
    if (!deleteMilestone(u, id)) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
