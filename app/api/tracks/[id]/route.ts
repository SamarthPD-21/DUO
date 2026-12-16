import { body, guardWrites, HttpError, requireUser, route } from "@/lib/server/http";
import { exactKeys, idParam, text } from "@/lib/server/validate";
import { deleteTrack, updateTrack } from "@/lib/server/repos/tracks";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["name"], ["name"]);
    const r = updateTrack(u, idParam(id), { name: text(b.name, "name", 80) });
    if (!r) throw new Error("missing");
    return r;
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const user = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteTrack(user, idParam(id))) throw new HttpError(404, "missing");
    return { ok: true };
  });
}
