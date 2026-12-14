import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { setContestPlan } from "@/lib/server/repos/contests";
import { boolean, text } from "@/lib/server/validate";

export async function PUT(req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    const contestId = text((await params).id, "contest id", 100);
    const input = await body(req);
    const going = boolean(input.going, "going");
    if (!setContestPlan(user, contestId, going)) throw new HttpError(404, "not found");
    return { id: contestId, going };
  });
}
