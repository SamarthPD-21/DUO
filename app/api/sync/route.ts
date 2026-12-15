import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, boolean } from "@/lib/server/validate";
import { schedule } from "@/lib/server/judges/sync";

export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["force"], ["force"]);
    const result = await schedule(u, { force: boolean(b.force, "force") });
    if (result.rateLimited) return json({ error: "limited", retryAfter: 60 }, 429);
    return json({ ok: true });
  });
}
