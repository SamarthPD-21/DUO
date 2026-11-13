import { formatMinutes } from "@/lib/client/date";
import { MEMBERS, hexToRgba, initials } from "@/lib/client/theme";
import type { MemberStats } from "@/lib/types";
import { FlameIcon } from "@/components/icons";
import { ProgressBar, StatTile } from "@/components/ui";

export function MemberCard({ member }: { member: MemberStats }) {
  const profile = MEMBERS[member.id];
  const accent = profile.accent;
  const maxTrack = Math.max(
    1,
    ...member.tracks.map((track) => track.weekMinutes),
  );
  const todayPercent =
    member.today.tasksTotal > 0
      ? (member.today.tasksDone / member.today.tasksTotal) * 100
      : 0;

  return (
    <article
      aria-labelledby={`member-${member.id}-name`}
      className="glass relative min-w-0 overflow-hidden p-5 sm:p-6"
      style={{ borderColor: hexToRgba(accent, 0.24) }}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full blur-3xl"
        style={{ backgroundColor: profile.soft }}
        aria-hidden="true"
      />

      <div className="relative flex items-center gap-3">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-2xl font-display text-base font-bold text-ink-950"
          style={{
            background: `linear-gradient(140deg, ${accent}, ${hexToRgba(accent, 0.6)})`,
            boxShadow: `0 14px 34px -16px ${profile.glow}`,
          }}
          aria-hidden="true"
        >
          {initials(profile.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h3
            id={`member-${member.id}-name`}
            className="font-display text-lg font-semibold text-white"
          >
            {profile.nickname}
          </h3>
          <p className="truncate text-xs text-muted">{member.name}</p>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-2xs font-semibold"
          style={{
            borderColor: hexToRgba(accent, 0.28),
            backgroundColor: hexToRgba(accent, 0.1),
            color: profile.accentText,
          }}
        >
          <FlameIcon size={12} />
          {member.streak}d
        </span>
      </div>

      <p className="relative mt-4 text-sm text-soft">
        <span className="font-semibold text-white">{member.nickname}</span> brought{" "}
        <span className="font-semibold" style={{ color: profile.accentText }}>
          {member.today.tasksDone}
        </span>{" "}
        {member.today.tasksDone === 1 ? "win" : "wins"} today.
      </p>

      <div className="relative mt-4 grid grid-cols-3 gap-2">
        <StatTile
          label="Tasks"
          value={`${member.today.tasksDone}/${member.today.tasksTotal}`}
          tone={member.id}
          size="sm"
        />
        <StatTile
          label="Focus"
          value={formatMinutes(member.today.focusMinutes)}
          tone={member.id}
          size="sm"
        />
        <StatTile
          label="Check-in"
          value={member.today.checkedIn ? "Yes" : "—"}
          tone={member.id}
          size="sm"
        />
      </div>

      <ProgressBar
        className="relative mt-3"
        value={todayPercent}
        tone={member.id}
        size="sm"
        label="Today"
      />

      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <StatTile
          label="Week focus"
          value={formatMinutes(member.weekFocusMinutes)}
          tone={member.id}
          size="sm"
        />
        <StatTile
          label="Week tasks"
          value={String(member.weekTasksDone)}
          tone={member.id}
          size="sm"
        />
      </div>

      <div className="relative mt-5">
        <p className="eyebrow">Tracks this week</p>
        <div className="mt-2 space-y-2">
          {member.tracks.length === 0 ? (
            <p className="text-xs text-faint">No tracks yet.</p>
          ) : (
            member.tracks.map((track) => (
              <div key={track.id}>
                <div className="mb-1 flex items-center justify-between gap-2 text-2xs">
                  <span className="truncate text-soft">
                    <span aria-hidden="true">{track.emoji}</span> {track.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-faint">
                    {formatMinutes(track.weekMinutes)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.min(100, (track.weekMinutes / maxTrack) * 100)}%`,
                      backgroundColor: track.color || accent,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="relative mt-5">
        <p className="eyebrow">Goals in motion</p>
        <div className="mt-2 space-y-1.5">
          {member.goals.length === 0 ? (
            <p className="text-xs text-faint">No active goals yet.</p>
          ) : (
            member.goals.map((goal) => (
              <div
                key={goal.id}
                className="flex items-center justify-between gap-3 text-2xs"
              >
                <span className="truncate text-soft">{goal.title}</span>
                <span className="tabular-nums text-faint">{goal.progress}%</span>
              </div>
            ))
          )}
        </div>
      </div>

    </article>
  );
}
