import type { Dashboard, MemberStats, UserId } from "../../types";
import type { DashboardData, ActivityRow } from "./load";
import { daysBetween, shiftDate } from "../time";
import { PEOPLE } from "../people";

const users: readonly UserId[] = ["samu", "sansu"];

export function levelForXp(xp: number): { level: number; title: string; xpIntoLevel: number; xpForNextLevel: number } {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
  const start = 100 * (level - 1) ** 2;
  const next = 100 * level ** 2;
  const title = level >= 15 ? "Legends" : level >= 10 ? "World-Class" : level >= 7 ? "Unstoppable" : level >= 4 ? "Momentum" : level >= 2 ? "Ignite" : "Spark";
  return { level, title, xpIntoLevel: xp - start, xpForNextLevel: next - start };
}

function activityIndex(rows: ActivityRow[]): Map<string, ActivityRow> {
  return new Map(rows.map((row) => [`${row.user_id}:${row.date}`, row]));
}

function isActive(index: Map<string, ActivityRow>, user: UserId, date: string): boolean {
  const day = index.get(`${user}:${date}`);
  return Boolean(day && (day.tasks_done > 0 || day.focus_minutes >= 25 || day.checked_in > 0));
}

function personalStreak(index: Map<string, ActivityRow>, user: UserId, today: string): number {
  let cursor = isActive(index, user, today) ? today : shiftDate(today, -1);
  let count = 0;
  while (isActive(index, user, cursor)) {
    count++;
    cursor = shiftDate(cursor, -1);
  }
  return count;
}

function teamStreak(index: Map<string, ActivityRow>, today: string): number {
  const activeForBoth = (date: string) => users.every((user) => isActive(index, user, date));
  let cursor = activeForBoth(today) ? today : shiftDate(today, -1);
  let count = 0;
  while (activeForBoth(cursor)) {
    count++;
    cursor = shiftDate(cursor, -1);
  }
  return count;
}

function bestTeamStreak(index: Map<string, ActivityRow>, today: string): number {
  const activeDates = [...index.values()].filter((row) => row.date <= today && (row.tasks_done > 0 || row.focus_minutes >= 25 || row.checked_in > 0)).map((row) => row.date);
  if (activeDates.length === 0) return 0;
  const first = activeDates.sort()[0];
  let best = 0;
  let run = 0;
  for (let date = first; date <= today; date = shiftDate(date, 1)) {
    if (users.every((user) => isActive(index, user, date))) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}

export function computeDashboard(data: DashboardData, today: string, weekStart: string, heatStart: string, quote: Dashboard["quote"]): Dashboard {
  const index = activityIndex(data.activity);
  const xpByUser = new Map(data.xp.map((row) => [row.user_id, row.xp]));
  const totalXp = users.reduce((sum, user) => sum + (xpByUser.get(user) ?? 0), 0);
  const level = levelForXp(totalXp);
  const members = {} as Record<UserId, MemberStats>;

  for (const user of users) {
    const todayActivity = index.get(`${user}:${today}`);
    const weekRows = data.activity.filter((row) => row.user_id === user && row.date >= weekStart && row.date <= today);
    const tracks = data.tracks.filter((row) => row.user_id === user).map((row) => ({ id: row.id, name: row.name, emoji: row.emoji, color: row.color, weekMinutes: row.week_minutes, weekTasksDone: row.week_tasks_done }));
    const goals = data.goals.filter((row) => row.user_id === user).map((row) => ({ id: row.id, title: row.title, progress: row.status === "done" ? 100 : row.total > 0 ? Math.round(100 * row.done / row.total) : 0 }));
    members[user] = {
      ...PEOPLE[user],
      id: user,
      today: { tasksDone: todayActivity?.tasks_done ?? 0, tasksTotal: todayActivity?.tasks_total ?? 0, focusMinutes: todayActivity?.focus_minutes ?? 0, checkedIn: (todayActivity?.checked_in ?? 0) > 0 },
      streak: personalStreak(index, user, today),
      weekFocusMinutes: weekRows.reduce((sum, row) => sum + row.focus_minutes, 0),
      weekTasksDone: weekRows.reduce((sum, row) => sum + row.tasks_done, 0),
      xp: xpByUser.get(user) ?? 0,
      tracks,
      goals,
    };
  }

  const heatmap: Dashboard["team"]["heatmap"] = [];
  for (let offset = 0; offset < 84; offset++) {
    const date = shiftDate(heatStart, offset);
    const entry: Dashboard["team"]["heatmap"][number] = { date, samu: 0, sansu: 0 };
    for (const user of users) {
      const row = index.get(`${user}:${date}`);
      const score = (row?.tasks_done ?? 0) * 10 + (row?.focus_minutes ?? 0);
      entry[user] = score <= 0 ? 0 : score < 25 ? 1 : score < 60 ? 2 : score < 120 ? 3 : 4;
    }
    heatmap.push(entry);
  }
  const weekFocusMinutes = users.reduce((sum, user) => sum + members[user].weekFocusMinutes, 0);
  const weekTasksDone = users.reduce((sum, user) => sum + members[user].weekTasksDone, 0);
  const todayTasksDone = users.reduce((sum, user) => sum + members[user].today.tasksDone, 0);
  const todayTasksTotal = users.reduce((sum, user) => sum + members[user].today.tasksTotal, 0);

  return {
    date: today,
    team: { streak: teamStreak(index, today), bestStreak: bestTeamStreak(index, today), xp: totalXp, level: level.level, levelTitle: level.title, xpIntoLevel: level.xpIntoLevel, xpForNextLevel: level.xpForNextLevel, weekFocusMinutes, weekTasksDone, todayTasksDone, todayTasksTotal, heatmap },
    members,
    deadlines: data.deadlines.map((deadline) => ({ id: deadline.id, title: deadline.title, date: deadline.date, who: deadline.who, note: deadline.note, isEstimate: deadline.is_estimate === 1, daysLeft: daysBetween(today, deadline.date) })),
    quote,
  };
}
