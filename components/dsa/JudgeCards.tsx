import { timeAgo } from "@/lib/client/date";
import type { DsaMember, JudgeStats } from "@/lib/types";
import { DIFFICULTY_COLOR, JUDGE_NAME, tierFor } from "./format";

function SolvedSplit({ stats }: { stats: JudgeStats }) {
  const parts = (["easy", "medium", "hard"] as const).map((key) => ({ key, value: stats[key] ?? 0 }));
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total === 0) return null;
  return (
    <div className="mt-3">
      <div className="flex h-2 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
        {parts.map((part) => (
          <span key={part.key} style={{ width: `${(part.value / total) * 100}%`, backgroundColor: DIFFICULTY_COLOR[part.key] }} />
        ))}
      </div>
      <p className="mt-1.5 flex gap-3 text-xs text-muted tabular">
        {parts.map((part) => (
          <span key={part.key} className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[part.key] }} />
            {part.value} {part.key}
          </span>
        ))}
      </p>
    </div>
  );
}

function JudgeCard({ stats }: { stats: JudgeStats }) {
  const tier = tierFor(stats);
  return (
    <li className="py-4">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-chalk">{JUDGE_NAME[stats.platform]}</p>
          <p className="truncate text-xs text-faint">@{stats.handle}</p>
        </div>
        <p className="shrink-0 text-right">
          <span className="font-display text-2xl font-bold text-chalk tabular">{stats.solved}</span>
          <span className="ml-1 text-xs text-muted">solved</span>
        </p>
      </div>
      {stats.rating !== null ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular">
          <span className="font-semibold" style={{ color: tier?.color }}>{stats.rating}</span>
          {tier ? <span className="text-xs" style={{ color: tier.color }}>{tier.label}</span> : null}
          {stats.maxRating !== null ? <span className="text-xs text-muted">max {stats.maxRating}</span> : null}
          {stats.contests !== null ? <span className="text-xs text-muted">{stats.contests} contests</span> : null}
        </p>
      ) : null}
      {stats.platform === "leetcode" ? <SolvedSplit stats={stats} /> : null}
      {!stats.ok ? (
        <p className="mt-2 text-xs text-danger" role="status">
          Last sync failed{stats.error ? `: ${stats.error}` : ""}.
          {stats.fetchedAt ? ` Showing numbers from ${timeAgo(stats.fetchedAt)}.` : ""}
        </p>
      ) : null}
    </li>
  );
}

export function JudgeCards({ member }: { member: DsaMember }) {
  if (member.judges.length === 0) return null;
  return (
    <ul className="divide-y divide-line">
      {member.judges.map((stats) => <JudgeCard key={stats.platform} stats={stats} />)}
    </ul>
  );
}

/** Last 30 days as a strip of squares; the count is in each square's label. */
export function SolveStrip({ member, color }: { member: DsaMember; color: string }) {
  const peak = Math.max(1, ...member.last30.map((day) => day.solved));
  return (
    <ol className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1" aria-label="Problems solved in the last 30 days">
      {member.last30.map((day) => (
        <li
          key={day.date}
          title={`${day.date}: ${day.solved}`}
          className="aspect-square rounded-[4px] bg-ink-700"
          style={day.solved > 0 ? { backgroundColor: color, opacity: 0.3 + 0.7 * (day.solved / peak) } : undefined}
        >
          <span className="sr-only">{day.date}: {day.solved} solved</span>
        </li>
      ))}
    </ol>
  );
}
