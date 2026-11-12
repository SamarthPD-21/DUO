import { buildDashboard } from "@/lib/server/stats";
import { requireUser, route } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
export async function GET(req: Request) {
  return route(async () => {
    await requireUser();
    const raw = new URL(req.url).searchParams.get("date");
    return buildDashboard(raw ? date(raw) : undefined);
  });
}
