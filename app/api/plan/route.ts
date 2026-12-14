import { requireUser, route } from "@/lib/server/http";
import { getPlan } from "@/lib/server/repos/plan";
import {
  refreshContestsIfStale,
  waitForContestRefresh,
} from "@/lib/server/repos/contests";
import { date, int } from "@/lib/server/validate";
import { todayInTz } from "@/lib/server/time";

export async function GET(req: Request) {
  return route(async () => {
    await requireUser();
    const search = new URL(req.url).searchParams;
    const rawFrom = search.get("from");
    const rawDays = search.get("days");
    const from = rawFrom === null ? todayInTz() : date(rawFrom, "from");
    const days = rawDays === null ? 7 : int(Number(rawDays), "days", 1, 14);
    await waitForContestRefresh(refreshContestsIfStale());
    return getPlan(from, days);
  });
}
