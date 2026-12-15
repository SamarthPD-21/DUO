import { requireUser, route } from "@/lib/server/http";
import { meFor } from "@/lib/server/auth";
import { shiftDate } from "@/lib/server/time";
import { solveHistory } from "@/lib/server/repos/dsa";
import type { PracticeHistory } from "@/lib/types";

const DAYS = 28;

/** Counted solves for both people over the last 28 dates through today, oldest first. */
export async function GET(request: Request) {
  return route(async (): Promise<PracticeHistory> => {
    const user = await requireUser(request);
    const through = meFor(user).today;
    const dates = Array.from({ length: DAYS }, (_, i) => shiftDate(through, i - DAYS + 1));
    const samu = solveHistory("samu", dates);
    const sansu = solveHistory("sansu", dates);
    return {
      through,
      days: dates.map((date, i) => ({ date, members: { samu: samu[i], sansu: sansu[i] } })),
    };
  });
}
