import { shiftDate } from "../time";
import type { U, Day, Week, Practice, Member, Count, Solve, Pair } from "../../types";
import { meFor } from "../auth";

import { getDb, one } from "../db";
import { listTasks } from "./tasks";
import { listBothTracks } from "./tracks";
import { getIntention } from "./dayGoals";
import { getCheckin } from "./checkins";
import { listFocusSessions } from "./focus";
import { getAgenda } from "./shared";
import { countSolved, dailySolves } from "./dsa";
import { listJudgeStats } from "./judges";
import { listContests } from "./contests";
import { listDueProblems } from "./problems";
import { workHistory } from "./work";

export function getDay(user: U, date: string, now = Date.now()): Day {
  const me = meFor(user, now);
  const member = (id: U): Member => {
    const count = countSolved(id, date);
    const focus = listFocusSessions(id, date).reduce((n, f) => n + f.minutes, 0);
    return {
      ...count,
      mission: getIntention(id, date),
      tasks: listTasks(id, date),
      focusMinutes: focus,
      checkedIn: Boolean(getCheckin(id, date)),
    };
  };
  const members = { samu: member("samu"), sansu: member("sansu") } as Pair<Member>;
  const focus = listFocusSessions(user, date);
  const checkin = getCheckin(user, date);
  const unread = Number(
    one<{ n: number }>(getDb(), "SELECT COUNT(*) AS n FROM cheers WHERE to_user=? AND seen=0", user)
      ?.n ?? 0,
  );
  const marked = Boolean(one(getDb(), "SELECT 1 FROM marks WHERE user_id=? AND date=?", user, date));
  const yesterday = listTasks(user, shiftDate(date, -1)).filter((t) => !t.done);
  return {
    me,
    date,
    members,
    focus,
    checkin,
    unread,
    tracks: listBothTracks(),
    agenda: getAgenda(date),
    connected: listJudgeStats(user).map((s) => s.platform),
    marked,
    yesterdayOpen: date === me.today ? yesterday : [],
    work: workHistory(me.today),
  };
}
export function getWeek(user: U, from: string, now = Date.now()): Week {
  const me = meFor(user, now);
  const days = [] as Week["days"];
  for (let i = 0; i < 7; i++) days.push(getAgenda(shiftDate(from, i)));
  return { me, days, tracks: listBothTracks() };
}
export function getPractice(user: U, date: string, now = Date.now()): Practice {
  const me = meFor(user, now);
  const count = (id: U) => dailySolves(id, date);
  const members = { samu: count("samu"), sansu: count("sansu") } as Pair<Count & { solves: Solve[] }>;
  const due = listDueProblems(user, me.today);
  const contests = listContests(now, now + 14 * 86400000);
  const feeds = ["leetcode", "codeforces", "codechef"].map((platform) => {
    const r = one<{ good_at: number | null; error: string | null }>(
      getDb(),
      "SELECT good_at,error FROM feeds WHERE platform=?",
      platform,
    );
    return {
      platform: platform as "leetcode" | "codeforces" | "codechef",
      goodAt: r?.good_at ?? null,
      error: r?.error ?? null,
    };
  });
  return { me, date, members, judges: listJudgeStats(user), contests, feeds, due };
}
