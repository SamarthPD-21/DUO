import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text, date } from "@/lib/server/validate";
import { setIntention } from "@/lib/server/repos/dayGoals";
export async function PUT(request: Request, { params }: { params: Promise<{ date: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { date: d } = await params;
    const b = await body(request);
    exactKeys(b, ["mission"], ["mission"]);
    setIntention(u, date(d), text(b.mission, "mission", 140, false));
    return json({ ok: true });
  });
}
