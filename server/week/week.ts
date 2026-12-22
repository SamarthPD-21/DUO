import { meFor } from "@/server/auth/identity";
import { shiftDate } from "@/server/time";
import { listBothTracks } from "@/server/today/tracks";
import type { UserId, Week } from "@/shared/types";
import { getAgenda } from "./agenda";

/** Everything the Week screen shows for the week starting on a Monday. */
export function getWeek(user: UserId, monday: string, now = Date.now()): Week {
  return {
    me: meFor(user, now),
    days: Array.from({ length: 7 }, (_, i) => getAgenda(shiftDate(monday, i))),
    tracks: listBothTracks(),
  };
}
