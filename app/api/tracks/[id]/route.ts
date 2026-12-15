import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, idParam, text } from "@/lib/server/validate";
import { updateTrack } from "@/lib/server/repos/tracks";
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
