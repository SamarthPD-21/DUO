import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, boolean, contestId } from "@/lib/server/validate";
import { setContestPlan } from "@/lib/server/repos/contests";
import { HttpError } from "@/lib/server/http";
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["going"], ["going"]);
    const r = setContestPlan(u, contestId((await params).id), boolean(b.going, "going"));
    if (!r) throw new HttpError(404, "missing");
    if (r.going.includes(u) === false && b.going === true) throw new HttpError(409, "conflict");
    return r;
  });
}
