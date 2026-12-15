import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, oneOf, int, idParam } from "@/lib/server/validate";
import { reviewProblem } from "@/lib/server/repos/problems";
import { HttpError } from "@/lib/server/http";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["action", "stage"], ["action", "stage"]);
    const r = reviewProblem(
      u,
      idParam((await params).id),
      oneOf(b.action, "action", ["done", "again"]),
      int(b.stage, "stage", 0, 3),
    );
    if (!r) throw new HttpError(409, "conflict");
    return r;
  });
}
