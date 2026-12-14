import { body, requireUser, route } from "@/lib/server/http";
import { setDsaTarget } from "@/lib/server/repos/dsa";
import { int } from "@/lib/server/validate";

export async function PUT(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const dailyTarget = int(input.dailyTarget, "dailyTarget", 1, 20);
    return { dailyTarget: setDsaTarget(user, dailyTarget) };
  });
}
