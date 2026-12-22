"use client";

import { useCallback } from "react";
import { api } from "@/client/core/api";
import { useLive } from "@/client/core/live";
import type { ClassSlot, Deadline, Goal, IsoDate, Note, Week } from "@/shared/types";

/** One week's plans with the lists the two share. */
export type WeekData = {
  week: Week;
  classes: ClassSlot[];
  deadlines: Deadline[];
  goals: Goal[];
  notes: Note[];
};

export function useWeekData(initial: WeekData, monday: IsoDate) {
  const load = useCallback(
    async (signal: AbortSignal): Promise<WeekData> => {
      const [week, classes, deadlines, goals, notes] = await Promise.all([
        api.week(monday, signal),
        api.classes(signal),
        api.deadlines(signal),
        api.goals(signal),
        api.notes(signal),
      ]);
      return { week, classes, deadlines, goals, notes };
    },
    [monday],
  );
  return useLive(initial, load);
}
