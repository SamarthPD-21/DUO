import { formatMinutes } from "@/lib/client/date";
import { cn, MEMBERS } from "@/lib/client/theme";
import type { DayPlan, MemberStats } from "@/lib/types";
import { FlameIcon } from "@/components/icons";
import { StaticCheck } from "@/components/ui/StaticCheck";

/** One person's day, read-only: mission, day goals, and the numbers behind their wall. */
export function MemberDay({ member, plan }: { member: MemberStats; plan: DayPlan | null }) {
  const profile = MEMBERS[member.id];
  const goals = plan?.goals ?? [];
  const mission = plan?.mission ?? member.today.mission;
  const maxTrack = Math.max(1, ...member.tracks.map((track) => track.weekMinutes));

  return (
    <article aria-labelledby={`member-${member.id}-name`} className="min-w-0 border-t-2 pt-4" style={{ borderColor: profile.accent }}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`member-${member.id}-name`} className="font-display text-xl font-bold text-chalk">
          {profile.nickname} <span className="text-sm font-normal text-faint">{member.name}</span>
        </h3>
        <span className="tabular inline-flex items-center gap-1 text-sm" style={{ color: profile.accentText }}>
          <FlameIcon size={14} />
          {member.streak} {member.streak === 1 ? "day" : "days"}
        </span>
      </div>

      <p className={cn("mt-3 font-display text-lg font-semibold", mission ? "text-chalk" : "text-faint")}>
        {mission || "No mission set yet"}
      </p>

      <h4 className="mt-4 text-xs font-medium text-muted">Goals for today</h4>
      {goals.length === 0 ? (
        <p className="mt-1 text-sm text-faint">None yet.</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {goals.map((goal) => (
            <li key={goal.id} className="flex items-start gap-3 py-2.5 text-sm">
              <StaticCheck done={goal.done} color={profile.accent} />
              <span className={goal.done ? "text-faint line-through decoration-faint/60" : "text-chalk"}>
                {goal.title}
              </span>
              <span className="sr-only">{goal.done ? "(done)" : "(not done yet)"}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-line py-3 text-sm">
        <div>
          <dt className="text-xs text-faint">Tasks</dt>
          <dd className="tabular font-semibold text-chalk">{member.today.tasksDone}/{member.today.tasksTotal}</dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Focus</dt>
          <dd className="tabular font-semibold text-chalk">{formatMinutes(member.today.focusMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Check-in</dt>
          <dd className="font-semibold text-chalk">{member.today.checkedIn ? "Done" : "Not yet"}</dd>
        </div>
      </dl>

      <h4 className="mt-4 text-xs font-medium text-muted">
        This week: {formatMinutes(member.weekFocusMinutes)} focused, {member.weekTasksDone} tasks done
      </h4>
      {member.tracks.length === 0 ? (
        <p className="mt-1 text-sm text-faint">No tracks yet.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {member.tracks.map((track) => (
            <li key={track.id}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-soft">{track.name}</span>
                <span className="tabular shrink-0 text-faint">{formatMinutes(track.weekMinutes)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink-700">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${Math.min(100, (track.weekMinutes / maxTrack) * 100)}%`,
                    backgroundColor: track.color || profile.accent,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {member.goals.length > 0 ? (
        <>
          <h4 className="mt-4 text-xs font-medium text-muted">Long-term goals</h4>
          <ul className="mt-1 space-y-1">
            {member.goals.map((goal) => (
              <li key={goal.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-soft">{goal.title}</span>
                <span className="tabular text-faint">{goal.progress}%</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </article>
  );
}
