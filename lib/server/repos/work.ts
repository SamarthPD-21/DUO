import { all, getDb } from "../db";
import { shiftDate } from "../time";
import type { U, WorkDay } from "../../types";
import { solveHistory } from "./dsa";

type WorkRow = { user_id: U; date: string; count: number };

export function workHistory(through: string): WorkDay[] {
  const dates = Array.from({ length: 7 }, (_, index) => shiftDate(through, index - 6));
  const from = dates[0];
  const db = getDb();
  const tasks = all<WorkRow>(db, `
    SELECT user_id, date, COUNT(*) AS count FROM tasks
    WHERE date BETWEEN ? AND ? AND done=1 GROUP BY user_id, date
  `, from, through);
  const focus = all<WorkRow>(db, `
    SELECT user_id, date, SUM(minutes) AS count FROM focus
    WHERE date BETWEEN ? AND ? GROUP BY user_id, date
  `, from, through);
  const byDate = (rows: WorkRow[]) => new Map(rows.map((row) => [`${row.user_id}:${row.date}`, row.count]));
  const tasksFor = byDate(tasks);
  const focusFor = byDate(focus);
  const solves = { samu: solveHistory("samu", dates), sansu: solveHistory("sansu", dates) };
  return dates.map((date, index) => {
    const count = (id: U) => ({
      tasks: tasksFor.get(`${id}:${date}`) ?? 0,
      focusMinutes: focusFor.get(`${id}:${date}`) ?? 0,
      solved: solves[id][index].solved,
    });
    return { date, members: { samu: count("samu"), sansu: count("sansu") } };
  });
}
