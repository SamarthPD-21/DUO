import type { DsaMember, DsaOverview, SolvedProblem, UserId } from "../../types";
import { all, getDb, one, run } from "../db";
import { partnerOf } from "../people";
import { shiftDate } from "../time";
import { getAllJudgeStats } from "./judges";
import { listContests } from "./contests";
import { listCountedDsaSolves, type CountedDsaSolve } from "../dsa-solves";

interface DailyCountRow { user_id: UserId; date: string; solved: number }
interface UserCountRow { solved: number }
interface TargetRow { user_id: UserId; daily_target: number }
interface DueRow { user_id: UserId; due: number }

const users: readonly UserId[] = ["samu", "sansu"];

export function setDsaTarget(user: UserId, dailyTarget: number): number {
  run(
    getDb(),
    `INSERT INTO dsa_settings(user_id,daily_target) VALUES(?,?)
     ON CONFLICT(user_id) DO UPDATE SET daily_target=excluded.daily_target`,
    user,
    dailyTarget,
  );
  return dailyTarget;
}

export function getDsaTarget(user: UserId): number {
  return one<{ daily_target: number }>(
    getDb(),
    "SELECT daily_target FROM dsa_settings WHERE user_id=?",
    user,
  )?.daily_target ?? 3;
}

function activeStreak(
  daily: Map<string, number>,
  user: UserId,
  today: string,
): number {
  let cursor = (daily.get(`${user}:${today}`) ?? 0) > 0 ? today : shiftDate(today, -1);
  let streak = 0;
  while ((daily.get(`${user}:${cursor}`) ?? 0) > 0) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

function teamStreak(daily: Map<string, number>, today: string): number {
  const both = (date: string) => users.every((user) => (daily.get(`${user}:${date}`) ?? 0) > 0);
  let cursor = both(today) ? today : shiftDate(today, -1);
  let streak = 0;
  while (both(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

function bestTeamStreak(daily: Map<string, number>, today: string, first: string): number {
  let best = 0;
  let run = 0;
  for (let cursor = first; cursor <= today; cursor = shiftDate(cursor, 1)) {
    if (users.every((user) => (daily.get(`${user}:${cursor}`) ?? 0) > 0)) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}

function toMember(
  user: UserId,
  date: string,
  allCounts: DailyCountRow[],
  daily: Map<string, number>,
  targets: Map<UserId, number>,
  due: Map<UserId, number>,
  todayRows: CountedDsaSolve[],
  stats: Record<UserId, ReturnType<typeof getAllJudgeStats>[UserId]>,
): DsaMember {
  const weekStart = shiftDate(date, -6);
  const last30Start = shiftDate(date, -29);
  const userRows = allCounts.filter((row) => row.user_id === user);
  const last30 = Array.from({ length: 30 }, (_, index) => {
    const day = shiftDate(last30Start, index);
    return { date: day, solved: daily.get(`${user}:${day}`) ?? 0 };
  });
  const today = todayRows
    .filter((row) => row.user_id === user)
    .map((row): SolvedProblem => ({
      platform: row.platform,
      title: row.title,
      url: row.url,
      difficulty: row.difficulty,
      solvedAt: row.solved_at,
    }));
  return {
    userId: user,
    target: targets.get(user) ?? 3,
    solvedToday: daily.get(`${user}:${date}`) ?? 0,
    streak: activeStreak(daily, user, date),
    weekSolved: userRows
      .filter((row) => row.date >= weekStart && row.date <= date)
      .reduce((total, row) => total + row.solved, 0),
    judges: stats[user],
    today,
    last30,
    dueRevisions: due.get(user) ?? 0,
  };
}

export function getDsaOverview(user: UserId, date: string, now = Date.now()): DsaOverview {
  const solves = listCountedDsaSolves(date);
  const dailyCounts = new Map<string, DailyCountRow>();
  for (const solve of solves) {
    const key = `${solve.user_id}:${solve.date}`;
    const row = dailyCounts.get(key) ?? {
      user_id: solve.user_id,
      date: solve.date,
      solved: 0,
    };
    row.solved++;
    dailyCounts.set(key, row);
  }
  const counts = [...dailyCounts.values()];
  const daily = new Map(counts.map((row) => [`${row.user_id}:${row.date}`, row.solved]));
  const targetRows = all<TargetRow>(
    getDb(),
    "SELECT user_id,daily_target FROM dsa_settings",
  );
  const targets = new Map(targetRows.map((row) => [row.user_id, row.daily_target]));
  const dueRows = all<DueRow>(
    getDb(),
    "SELECT user_id,COUNT(*) AS due FROM problem_log WHERE revisit_on IS NOT NULL AND revisit_on<=? GROUP BY user_id",
    date,
  );
  const due = new Map(dueRows.map((row) => [row.user_id, row.due]));
  const solveRows = solves.filter((solve) => solve.date === date);
  const partner = partnerOf(user);
  const stats = getAllJudgeStats();
  const me = toMember(user, date, counts, daily, targets, due, solveRows, stats);
  const them = toMember(partner, date, counts, daily, targets, due, solveRows, stats);
  const weekStart = shiftDate(date, -6);
  const weekSolved = counts
    .filter((row) => row.date >= weekStart && row.date <= date)
    .reduce((total, row) => total + row.solved, 0);
  const firstActiveDate = counts.reduce(
    (first, row) => row.date < first ? row.date : first,
    date,
  );
  const allTime = all<UserCountRow>(
    getDb(),
    `SELECT COUNT(*) AS solved FROM (
       SELECT 1 FROM judge_solves
       UNION ALL
       SELECT 1 FROM problem_log
     )`,
  );
  const allTimeSolved = allTime[0]?.solved ?? 0;
  const contestFrom = now;
  const contestTo = now + 14 * 24 * 60 * 60_000;
  return {
    date,
    me,
    partner: them,
    team: {
      streak: teamStreak(daily, date),
      bestStreak: bestTeamStreak(daily, date, firstActiveDate),
      weekSolved,
      allTimeSolved,
    },
    contests: listContests(contestFrom, contestTo),
  };
}
