import { all } from "@/server/db";
import { forBoth } from "@/server/people";
import { solveHistory } from "@/server/practice/solves";
import { shiftDate } from "@/server/time";
import type { UserId, WorkDay } from "@/shared/types";

const DAYS = 7;

/** Finished tasks, focused minutes and solves for both people over the last seven days, oldest first. */
export function recentWork(through: string): WorkDay[] {
  const dates = Array.from({ length: DAYS }, (_, i) => shiftDate(through, i - DAYS + 1));
  const tally = (sql: string) => {
    const rows = all<{ user_id: UserId; date: string; total: number }>(sql, dates[0], through);
    const totals = new Map(rows.map((row) => [`${row.user_id} ${row.date}`, row.total]));
    return (user: UserId, date: string) => totals.get(`${user} ${date}`) ?? 0;
  };
  const tasks = tally(`SELECT user_id,date,COUNT(*) AS total FROM tasks
    WHERE date BETWEEN ? AND ? AND done=1 GROUP BY user_id,date`);
  const minutes = tally(`SELECT user_id,date,SUM(minutes) AS total FROM focus
    WHERE date BETWEEN ? AND ? GROUP BY user_id,date`);
  const solves = forBoth((user) => solveHistory(user, dates));
  return dates.map((date, i) => ({
    date,
    members: forBoth((user) => ({
      tasks: tasks(user, date),
      focusMinutes: minutes(user, date),
      solved: solves[user][i].solved,
    })),
  }));
}
