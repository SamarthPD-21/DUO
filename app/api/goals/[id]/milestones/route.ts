import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text } from "@/lib/server/validate";
import { createMilestone } from "@/lib/server/repos/milestones";
import { HttpError } from "@/lib/server/http";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["title"], ["title"]);
    const s = createMilestone(u, idParam(id), text(b.title, "title", 200));
    if (!s) throw new HttpError(404, "missing");
    return json(s, 201);
  });
}
