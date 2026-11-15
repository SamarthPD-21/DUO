import { requireUser, route } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
import { getDayPlans } from "@/lib/server/repos/dayGoals";

export async function GET(req: Request) {
  return route(async () => {
    await requireUser();
    const day = date(new URL(req.url).searchParams.get("date"));
    return getDayPlans(day);
  });
}
