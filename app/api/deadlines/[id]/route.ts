import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, date, idParam, oneOf, text } from "@/lib/server/validate";
import { deleteDeadline, updateDeadline, type DeadlinePatch } from "@/lib/server/repos/deadlines";
export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    await requireUser();
    const id = idParam((await params).id), b = await body(req);
    const patch: DeadlinePatch = {};
    if (b.title !== undefined) {
      patch.title = text(b.title, "title", 200);
    }
    if (b.date !== undefined) {
      patch.date = date(b.date);
    }
    if (b.who !== undefined) {
      patch.who = oneOf(b.who, "who", ["samu", "sansu", "both"] as const);
    }
    if (b.note !== undefined) {
      patch.note = text(b.note, "note", 2000, false);
    }
    if (b.isEstimate !== undefined) {
      patch.isEstimate = boolean(b.isEstimate, "isEstimate");
    }
    const deadline = updateDeadline(id, patch);
    if (!deadline) throw new HttpError(404, "not found");
    return deadline;
  });
}
export async function DELETE(_r: Request, { params }: IdParams) {
  return route(async () => {
    await requireUser();
    if (!deleteDeadline(idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
