import { formatMinutes } from "@/lib/client/date";
import type { Dashboard } from "@/lib/types";
import { FlameIcon } from "@/components/icons";
import { ProgressBar } from "@/components/ui";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

export function TeamOverview({ team }: { team: Dashboard["team"] }) {
  const xpPercent = team.xpForNextLevel > 0 ? (team.xpIntoLevel / team.xpForNextLevel) * 100 : 0;

  return (
    <section aria-labelledby="team-heading">
      <h2 id="team-heading" className="font-display text-lg font-semibold">Team score</h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-end">
        <div className="flex items-end gap-3">
          <AnimatedNumber
            value={team.level}
            className="font-display text-6xl leading-none font-extrabold text-chalk"
          />
          <div className="pb-1">
            <p className="text-xs text-faint">Level</p>
            <p className="font-display text-lg font-semibold text-team-text">{team.levelTitle}</p>
          </div>
        </div>
        <div>
          <ProgressBar value={xpPercent} tone="team" size="md" label="Team XP" />
          <p className="mt-1.5 text-xs text-faint">
            <AnimatedNumber value={team.xpIntoLevel} className="text-chalk" /> of {team.xpForNextLevel} XP into this
            level
          </p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 sm:grid-cols-4">
        <div>
          <dt className="flex items-center gap-1 text-xs text-faint"><FlameIcon size={12} /> Team streak</dt>
          <dd className="tabular font-display text-2xl font-bold text-chalk">
            {team.streak} <span className="text-sm font-normal text-faint">{team.streak === 1 ? "day" : "days"}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Best streak</dt>
          <dd className="tabular font-display text-2xl font-bold text-chalk">{team.bestStreak}</dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Week focus</dt>
          <dd className="tabular font-display text-2xl font-bold text-chalk">{formatMinutes(team.weekFocusMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Week tasks</dt>
          <dd className="tabular font-display text-2xl font-bold text-chalk">{team.weekTasksDone}</dd>
        </div>
      </dl>
    </section>
  );
}
