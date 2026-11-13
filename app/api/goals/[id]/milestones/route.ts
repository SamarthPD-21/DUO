import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { idParam, text } from "@/lib/server/validate";
import { createMilestone } from "@/lib/server/repos/milestones";
export async function POST(req: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(),
      gid = idParam((await params).id),
      b = await body(req);
    const milestone = createMilestone(u, gid, text(b.title, "title", 200));
    if (!milestone) throw new HttpError(404, "not found");
    return milestone;
  });
}
