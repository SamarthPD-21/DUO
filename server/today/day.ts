import { meFor } from "@/server/auth/identity";
import { countUnread, latestCheer } from "@/server/chat/cheers";
import { one } from "@/server/db";
import { forBoth } from "@/server/people";
import { listJudgeStats } from "@/server/practice/judge-stats";
import { countSolved } from "@/server/practice/solves";
import { shiftDate } from "@/server/time";
import { getAgenda } from "@/server/week/agenda";
import type { Day, MemberDay, UserId } from "@/shared/types";
import { getCheckin } from "./checkins";
import { listFocus } from "./focus";
import { getIntention } from "./intentions";
import { recentWork } from "./recent-work";
import { listTasks } from "./tasks";
import { listBothTracks } from "./tracks";

function memberDay(user: UserId, date: string): MemberDay {
  return {
    ...countSolved(user, date),
    mission: getIntention(user, date),
    tasks: listTasks(user, date),
    focusMinutes: listFocus(user, date).reduce((sum, session) => sum + session.minutes, 0),
    checkedIn: getCheckin(user, date) !== null,
  };
}

/** Everything the Today screen shows for one date. */
export function getDay(user: UserId, date: string, now = Date.now()): Day {
  const me = meFor(user, now);
  const yesterday = () => listTasks(user, shiftDate(date, -1)).filter((task) => !task.done);
  return {
    me,
    date,
    members: forBoth((id) => memberDay(id, date)),
    focus: listFocus(user, date),
    checkin: getCheckin(user, date),
    unread: countUnread(user),
    lastCheer: latestCheer(user),
    tracks: listBothTracks(),
    agenda: getAgenda(date),
    connected: listJudgeStats(user).map((judge) => judge.platform),
    marked: one("SELECT 1 FROM marks WHERE user_id=? AND date=?", user, date) !== undefined,
    yesterdayOpen: date === me.today ? yesterday() : [],
    work: recentWork(me.today),
  };
}
