import { formatMinutes } from "@/lib/client/date";
import { TEAM_COLOR } from "@/lib/client/theme";
import type { Dashboard } from "@/lib/types";
import { ProgressBar, Ring, SectionCard, StatTile } from "@/components/ui";

export function TeamOverview({ team }: { team: Dashboard["team"] }) {
  const xpPercent =
    team.xpForNextLevel > 0 ? (team.xpIntoLevel / team.xpForNextLevel) * 100 : 0;

  return (
    <SectionCard className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-amber-500/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full bg-rose-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
        <Ring
          progress={xpPercent}
          size={104}
          stroke={8}
          color={TEAM_COLOR}
          label={`Team level ${team.level}, ${Math.round(xpPercent)}% to next level`}
        >
          <div className="leading-none">
            <p className="font-display text-3xl font-bold text-white">
              {team.level}
            </p>
            <p className="mt-1 text-3xs font-semibold uppercase tracking-[0.18em] text-faint">
              level
            </p>
          </div>
        </Ring>

        <div className="min-w-0 flex-1">
          <p className="eyebrow">Team level · {team.levelTitle}</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {team.levelTitle} mode, together.
          </h2>
          <p className="mt-1 text-sm text-soft">
            {team.xpIntoLevel} of {team.xpForNextLevel} XP into this level. The
            next title is closer than it looks.
          </p>
          <ProgressBar
            className="mt-3"
            value={xpPercent}
            tone="team"
            size="lg"
            label="Team XP"
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/[0.12] to-rose-500/[0.06] px-4 py-3">
          <span className="animate-float text-3xl" aria-hidden="true">
            🔥
          </span>
          <div>
            <p className="font-display text-2xl font-bold tabular-nums text-white">
              {team.streak}
            </p>
            <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-amber-200/80">
              day team streak
            </p>
            <p className="mt-0.5 text-2xs text-faint">best {team.bestStreak}</p>
          </div>
        </div>
      </div>

      <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile
          label="Week focus"
          value={formatMinutes(team.weekFocusMinutes)}
          tone="team"
        />
        <StatTile label="Week tasks" value={String(team.weekTasksDone)} tone="mint" />
        <StatTile
          label="Today together"
          value={`${team.todayTasksDone}/${team.todayTasksTotal}`}
          tone="samu"
        />
        <StatTile label="Best streak" value={`${team.bestStreak}d`} tone="sansu" />
      </div>
    </SectionCard>
  );
}
