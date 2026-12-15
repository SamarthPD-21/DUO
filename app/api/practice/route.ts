import { requireUser, route } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
import { getPractice } from "@/lib/server/repos/stats";
export async function GET(request: Request) {
  return route(async () => {
    const u = await requireUser(request, true);
    const p = new URL(request.url).searchParams;
    if (p.size !== 1) throw new Error("invalid");
    const d = date(p.get("date"));
    return getPractice(u, d);
  });
}
