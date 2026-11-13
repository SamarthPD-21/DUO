import type { IdParams } from "@/lib/server/validate";
import { HttpError, requireUser, route } from "@/lib/server/http";
import { idParam } from "@/lib/server/validate";
import { markCheerSeen } from "@/lib/server/repos/cheers";
export async function POST(_r: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(), id = idParam((await params).id);
    if (!markCheerSeen(u, id)) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
