"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import {
  addDays,
  formatMinutes,
  formatShortDate,
  isToday,
  relativeDate,
  todayISO,
} from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks";
import { cn } from "@/lib/client/theme";
import type { Dashboard, Task, Track } from "@/lib/types";
import { ChevronLeftIcon, ChevronRightIcon, FlameIcon } from "@/components/icons";
import {
  ErrorNote,
  ProgressBar,
  Ring,
  SectionCard,
  Skeleton,
} from "@/components/ui";
import TasksPanel from "@/components/today/TasksPanel";
import FocusTimer from "@/components/today/FocusTimer";
import CheckinForm from "@/components/today/CheckinForm";

function DateSwitcher({
  date,
  onChange,
}: {
  date: string;
  onChange: (next: string) => void;
}) {
  const today = isToday(date);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn-icon"
        aria-label="Previous day"
        onClick={() => onChange(addDays(date, -1))}
      >
        <ChevronLeftIcon size={17} />
      </button>

      <div className="min-w-[9.5rem] text-center">
        <p className="font-display text-sm font-semibold text-white">
          {relativeDate(date)}
        </p>
        <p className="text-[0.68rem] text-white/35">{formatShortDate(date)}</p>
      </div>

      <button
        type="button"
        className="btn-icon"
        aria-label="Next day"
        onClick={() => onChange(addDays(date, 1))}
      >
        <ChevronRightIcon size={17} />
      </button>

      <button
        type="button"
        className={cn("btn-ghost ml-1 px-3 py-1.5 text-xs", today && "opacity-50")}
        onClick={() => onChange(todayISO())}
        disabled={today}
      >
        Today
      </button>
    </div>
  );
}

function TeamBanner({
  dashboard,
  loading,
  error,
  onRetry,
}: {
  dashboard: Dashboard | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading && !dashboard) {
    return (
      <SectionCard className="overflow-hidden">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-2.5 w-full" />
          </div>
        </div>
      </SectionCard>
    );
  }

  if (error && !dashboard) {
    return (
      <SectionCard>
        <ErrorNote message={error} onRetry={onRetry} />
      </SectionCard>
    );
  }

  if (!dashboard) return null;

  const { team } = dashboard;
  const xpPercent =
    team.xpForNextLevel > 0 ? (team.xpIntoLevel / team.xpForNextLevel) * 100 : 0;
  const taskPercent =
    team.todayTasksTotal > 0
      ? (team.todayTasksDone / team.todayTasksTotal) * 100
      : 0;

  return (
    <SectionCard className="relative overflow-hidden border-white/12">
      <div
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-violet-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-rose-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <Ring
          progress={xpPercent}
          size={88}
          stroke={7}
          color="#8b5cf6"
          label={`Team level ${team.level}, ${Math.round(xpPercent)}% to next level`}
        >
          <div className="leading-none">
            <p className="font-display text-2xl font-bold text-white">{team.level}</p>
            <p className="mt-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-white/40">
              level
            </p>
          </div>
        </Ring>

        <div className="min-w-0 flex-1">
          <p className="eyebrow">Team DUO</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {team.levelTitle}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {team.todayTasksDone} tasks done together today. One bar, one team.
          </p>
          <ProgressBar
            className="mt-3"
            value={xpPercent}
            tone="team"
            size="md"
            label={`${team.xpIntoLevel} / ${team.xpForNextLevel} XP`}
          />
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 sm:w-56">
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.08] px-3 py-2.5">
            <p className="flex items-center gap-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-amber-200/70">
              <FlameIcon size={12} /> Streak
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-amber-100">
              {team.streak} {team.streak === 1 ? "day" : "days"}
            </p>
          </div>
          <div className="rounded-xl border border-violet-400/20 bg-violet-500/[0.08] px-3 py-2.5">
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-violet-200/70">
              Best
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-violet-100">
              {team.bestStreak}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <div className="flex items-center justify-between text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-white/45">
              <span>Today together</span>
              <span className="tabular-nums text-white/70">
                {team.todayTasksDone}/{team.todayTasksTotal}
              </span>
            </div>
            <ProgressBar
              className="mt-1.5"
              value={taskPercent}
              tone="mint"
              size="sm"
            />
            <p className="mt-1.5 text-[0.62rem] text-white/30">
              {formatMinutes(team.weekFocusMinutes)} focused this week
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

export default function TodayPage() {
  const [date, setDate] = useState(() => todayISO());

  const dashboard = useApi<Dashboard>(`dashboard:${date}`, () =>
    api.getDashboard(date),
  );
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());
  const tasks = useApi<Task[]>(`tasks:${date}`, () => api.getTasks(date));

  const trackList = tracks.data ?? [];
  const taskList = tasks.data ?? [];

  return (
    <div className="animate-fade-up space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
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
        dashboard={dashboard.data}
        loading={dashboard.loading}
        error={dashboard.error}
        onRetry={dashboard.reload}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <TasksPanel
            date={date}
            tracks={trackList}
            tasks={tasks.data}
            loading={tasks.loading}
            loadError={tasks.error}
            setTasks={tasks.setData}
            reloadTasks={tasks.reload}
            onChanged={dashboard.reload}
          />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <FocusTimer
            date={date}
            tracks={trackList}
            tasks={taskList}
            onLogged={dashboard.reload}
          />
          <CheckinForm date={date} onSaved={dashboard.reload} />
        </div>
      </div>
    </div>
  );
}
