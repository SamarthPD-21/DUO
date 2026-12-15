import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, int } from "@/lib/server/validate";
import { setTarget } from "@/lib/server/repos/dsa";
export async function PUT(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["target"], ["target"]);
    const target = int(b.target, "target", 1, 20);
    setTarget(u, target);
    return json({ target });
  });
}
