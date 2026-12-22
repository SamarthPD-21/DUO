import { meFor } from "@/server/auth/identity";
import { forBoth } from "@/server/people";
import { shiftDate } from "@/server/time";
import type { Practice, PracticeHistory, UserId } from "@/shared/types";
import { listContests, listFeeds } from "./contests";
import { listJudgeStats } from "./judge-stats";
import { listDueProblems } from "./problems";
import { dailySolves, solveHistory } from "./solves";

const CONTESTS_AHEAD_MS = 14 * 86_400_000;
const HISTORY_DAYS = 28;

/** Everything the Practice screen shows for one date. */
export function getPractice(user: UserId, date: string, now = Date.now()): Practice {
  const me = meFor(user, now);
  return {
    me,
    date,
    members: forBoth((id) => dailySolves(id, date)),
    judges: listJudgeStats(user),
    contests: listContests(now, now + CONTESTS_AHEAD_MS),
    feeds: listFeeds(),
    due: listDueProblems(user, me.today),
  };
}

/** Both people's counted solves over the last four weeks, oldest first. */
export function getPracticeHistory(user: UserId): PracticeHistory {
  const through = meFor(user).today;
  const dates = Array.from({ length: HISTORY_DAYS }, (_, i) => shiftDate(through, i - HISTORY_DAYS + 1));
  const history = forBoth((id) => solveHistory(id, dates));
  return {
    through,
    days: dates.map((date, i) => ({ date, members: forBoth((id) => history[id][i]) })),
  };
}
