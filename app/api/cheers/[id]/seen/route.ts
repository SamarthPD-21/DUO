import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam } from "@/lib/server/validate";
import { markCheerSeen } from "@/lib/server/repos/cheers";
import { HttpError } from "@/lib/server/http";
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, []);
    const { id } = await params;
    if (!markCheerSeen(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
