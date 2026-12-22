import { listPlannedContests } from "@/server/practice/contests";
import { shiftDate, startOfDay, weekdayOf } from "@/server/time";
import type { Agenda } from "@/shared/types";
import { listBlocks } from "./blocks";
import { listClasses } from "./classes";
import { listDeadlines } from "./deadlines";
import { listGoals } from "./goals";

/** Everything either person has on a date. */
export function getAgenda(date: string): Agenda {
  const weekday = weekdayOf(date);
  return {
    date,
    blocks: listBlocks(date),
    classes: listClasses().filter((slot) => slot.weekday === weekday),
    deadlines: listDeadlines().filter((deadline) => deadline.date === date),
    contests: listPlannedContests(startOfDay(date), startOfDay(shiftDate(date, 1))),
    goals: listGoals().filter((goal) => goal.targetDate === date),
  };
}
