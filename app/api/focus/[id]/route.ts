import { guardWrites, requireUser, route, json } from "@/lib/server/http";
import { idParam } from "@/lib/server/validate";
import { deleteFocus } from "@/lib/server/repos/focus";
import { HttpError } from "@/lib/server/http";
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteFocus(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
