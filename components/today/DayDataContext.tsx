"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { DayData } from "@/lib/client/hooks/useDayData";
import type { Task, Track } from "@/lib/types";

interface DayDataContextValue {
  date: string;
  tracks: Track[];
  tasks: Task[];
  day: DayData;
  /** Tell the page that the server accepted an item being marked done. */
  onTickConfirmed: () => void;
}

const DayDataContext = createContext<DayDataContextValue | null>(null);

export function DayDataProvider({
  date,
  tracks,
  tasks,
  day,
  onTickConfirmed,
  children,
}: DayDataContextValue & { children: ReactNode }) {
  return (
    <DayDataContext.Provider value={{ date, tracks, tasks, day, onTickConfirmed }}>
      {children}
    </DayDataContext.Provider>
  );
}

export function useDayDataContext(): DayDataContextValue {
  const context = useContext(DayDataContext);
  if (!context) {
    throw new Error("useDayDataContext must be used inside DayDataProvider");
  }
  return context;
}
