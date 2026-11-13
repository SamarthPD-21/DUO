"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useDayData } from "@/lib/client/hooks/useDayData";
import type { Track } from "@/lib/types";
import { DayDataProvider } from "./DayDataContext";
import { DateSwitcher } from "./DateSwitcher";
import { TeamBanner } from "./TeamBanner";
import TasksPanel from "./tasks/TasksPanel";
import FocusTimer from "./focus/FocusTimer";
import CheckinForm from "./CheckinForm";

export default function TodayPage() {
  const [date, setDate] = useState(() => todayISO());
  const day = useDayData(date);
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());

  const trackList = useMemo(() => tracks.data ?? [], [tracks.data]);
  const taskList = useMemo(() => day.tasks.data ?? [], [day.tasks.data]);

  return (
    <DayDataProvider
      date={date}
      tracks={trackList}
      tasks={taskList}
      day={day}
    >
      <div className="animate-fade-up min-w-0 space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="eyebrow">Today</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Build today, <span className="text-gradient">together.</span>
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              Small bricks, big wall. You are not competing — you are both
              outrunning the version of you from yesterday.
            </p>
          </div>
          <DateSwitcher date={date} onChange={setDate} />
        </header>

        <TeamBanner
          dashboard={day.dashboard.data}
          loading={day.dashboard.loading}
          error={day.dashboard.error}
          onRetry={day.dashboard.reload}
        />

        <div className="grid grid-cols-1 min-w-0 gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <TasksPanel />
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-5">
            <FocusTimer
              date={date}
              tracks={trackList}
              tasks={taskList}
              tasksLoaded={!day.tasks.loading && day.tasks.error === null}
              focus={day.focus}
              onLogged={day.invalidate}
            />
            <CheckinForm
              date={date}
              checkin={day.checkin}
              onSaved={day.invalidate}
            />
          </div>
        </div>
      </div>
    </DayDataProvider>
  );
}
