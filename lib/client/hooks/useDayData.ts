"use client";

import { api } from "@/lib/client/api";
import type { Checkin, Dashboard, FocusSession, Task } from "@/lib/types";
import { useApi, type ApiResource } from "./useApi";

export interface DayData {
  dashboard: ApiResource<Dashboard>;
  tasks: ApiResource<Task[]>;
  focus: ApiResource<FocusSession[]>;
  checkin: ApiResource<Checkin | null>;
  /** Refresh the team banner after any mutation, wherever it happened. */
  invalidate: () => void;
}

export function useDayData(date: string): DayData {
  const dashboard = useApi<Dashboard>(`dashboard:${date}`, () =>
    api.getDashboard(date),
  );
  const tasks = useApi<Task[]>(`tasks:${date}`, () => api.getTasks(date));
  const focus = useApi<FocusSession[]>(`focus:${date}`, () =>
    api.getFocus(date),
  );
  const checkin = useApi<Checkin | null>(`checkin:${date}`, () =>
    api.getCheckin(date),
  );

  return {
    dashboard,
    tasks,
    focus,
    checkin,
    invalidate: dashboard.reload,
  };
}
