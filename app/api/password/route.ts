import { changePassword } from "@/lib/server/passwords";
import { body, guardWrites, route, requireUser } from "@/lib/server/http";
import { exactKeys, password } from "@/lib/server/validate";
export async function PUT(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["current", "next"], ["current", "next"]);
    const current = password(b.current, "current", 1, 1024);
    const next = password(b.next, "next", 10, 1024);
    return changePassword(u, current, next);
  });
}
