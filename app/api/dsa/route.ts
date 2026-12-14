import { getDsaOverview } from "@/lib/server/repos/dsa";
import { refreshContestsIfStale } from "@/lib/server/repos/contests";
import { partnerOf } from "@/lib/server/people";
import { route, requireUser } from "@/lib/server/http";
import { date } from "@/lib/server/validate";
import { todayInTz } from "@/lib/server/time";
import { syncUser } from "@/lib/server/judges/sync";

async function waitForSync(work: Promise<unknown>, milliseconds: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    work,
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, milliseconds);
    }),
  ]);
  if (timer !== undefined) clearTimeout(timer);
}

export async function GET(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const rawDate = new URL(req.url).searchParams.get("date");
    const targetDate = rawDate ? date(rawDate) : todayInTz();
    const partner = partnerOf(user);
    const refresh = Promise.all([
      syncUser(user),
      syncUser(partner),
      refreshContestsIfStale(),
    ]).catch((error: unknown) => {
      console.error("DSA refresh failed", error);
    });
    await waitForSync(refresh, 9_000);
    return getDsaOverview(user, targetDate);
  });
}
