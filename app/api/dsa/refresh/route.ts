import { requireUser, route, json } from "@/lib/server/http";
import { getDsaOverview } from "@/lib/server/repos/dsa";
import { syncUser } from "@/lib/server/judges/sync";
import { todayInTz } from "@/lib/server/time";

export async function POST() {
  return route(async () => {
    const user = await requireUser();
    const result = await syncUser(user, { force: true });
    if (result.rateLimited) return json({ error: "Please wait before refreshing again." }, 429);
    return getDsaOverview(user, todayInTz());
  });
}
