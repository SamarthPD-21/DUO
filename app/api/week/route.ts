import { requireUser, route } from "@/lib/server/http";
import { monday } from "@/lib/server/validate";
import { getWeek } from "@/lib/server/repos/stats";
export async function GET(request: Request) {
  return route(async () => {
    const u = await requireUser(request, true);
    const p = new URL(request.url).searchParams;
    if (p.size !== 1 || !p.has("from")) throw new Error("invalid");
    return getWeek(u, monday(p.get("from")));
  });
}
