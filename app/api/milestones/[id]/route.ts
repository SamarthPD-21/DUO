import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, boolean } from "@/lib/server/validate";
import { updateMilestone, deleteMilestone } from "@/lib/server/repos/milestones";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["title", "done"]);
    const patch: { title?: string; done?: boolean } = {};
    if (b.title !== undefined) patch.title = text(b.title, "title", 200);
    if (b.done !== undefined) patch.done = boolean(b.done, "done");
    const s = updateMilestone(u, idParam(id), patch);
    if (!s) throw new HttpError(404, "missing");
    return s;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteMilestone(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
