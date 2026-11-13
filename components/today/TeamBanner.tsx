import { formatMinutes } from "@/lib/client/date";
import type { Dashboard } from "@/lib/types";
import { FlameIcon } from "@/components/icons";
import { TEAM_COLOR } from "@/lib/client/theme";
import {
  ErrorNote,
  ProgressBar,
  Ring,
  SectionCard,
  Skeleton,
} from "@/components/ui";

export function TeamBanner({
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
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-7 w-56 max-w-full" />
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
          color={TEAM_COLOR}
          label={`Team level ${team.level}, ${Math.round(xpPercent)}% to next level`}
        >
          <div className="leading-none">
            <p className="font-display text-2xl font-bold text-white">{team.level}</p>
            <p className="mt-0.5 text-3xs font-semibold uppercase tracking-[0.18em] text-faint">
              level
            </p>
          </div>
        </Ring>

        <div className="min-w-0 flex-1">
          <p className="eyebrow">Team DUO</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {team.levelTitle}
          </h2>
          <p className="mt-1 text-sm text-soft">
            {team.todayTasksDone} tasks done together today. One bar, one team.
          </p>
          <p className="sr-only" data-testid="team-today">
            {team.xpIntoLevel} of {team.xpForNextLevel} XP to the next level.{" "}
            {team.todayTasksDone} of {team.todayTasksTotal} tasks done today.
          </p>
          <ProgressBar
            className="mt-3"
            value={xpPercent}
            tone="team"
            size="md"
            label={`${team.xpIntoLevel} / ${team.xpForNextLevel} XP`}
          />
        </div>

        <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:w-56">
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.08] px-3 py-2.5">
            <p className="flex items-center gap-1 text-3xs font-semibold uppercase tracking-[0.12em] text-amber-200/80">
              <FlameIcon size={12} /> Streak
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-amber-100">
              {team.streak} {team.streak === 1 ? "day" : "days"}
            </p>
          </div>
          <div className="rounded-xl border border-violet-400/20 bg-violet-500/[0.08] px-3 py-2.5">
            <p className="text-3xs font-semibold uppercase tracking-[0.12em] text-violet-200/80">
              Best
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-violet-100">
              {team.bestStreak}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <div className="flex items-center justify-between text-3xs font-semibold uppercase tracking-[0.12em] text-faint">
              <span>Today together</span>
              <span className="tabular-nums text-soft">
                {team.todayTasksDone}/{team.todayTasksTotal}
              </span>
            </div>
            <ProgressBar
              className="mt-1.5"
              value={taskPercent}
              tone="mint"
              size="sm"
            />
            <p className="mt-1.5 text-3xs text-faint">
              {formatMinutes(team.weekFocusMinutes)} focused this week
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
