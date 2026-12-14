import { PlusIcon } from "@/components/icons";
import { timeAgo } from "@/lib/client/date";
import type { DsaMember, JudgeStats } from "@/lib/types";
import { JUDGE_NAME, JUDGES, tierFor } from "./format";

function JudgeCard({ stats }: { stats: JudgeStats }) {
  const tier = tierFor(stats);
  return (
    <li className="py-3">
      <div className="flex min-h-11 items-center gap-3 text-sm">
        <div className="min-w-0 flex-1">
          <span className="font-medium text-chalk">{JUDGE_NAME[stats.platform]}</span>
          <span className="ml-2 text-xs text-faint">@{stats.handle}</span>
        </div>
        {stats.rating !== null ? (
          <span className="shrink-0 font-semibold tabular" style={{ color: tier?.color }}
            title={tier ? tier.label : undefined}>
            {stats.rating}
            {stats.maxRating !== null ? <span className="ml-1 text-xs font-normal text-muted">max {stats.maxRating}</span> : null}
          </span>
        ) : null}
        <span className="w-20 shrink-0 text-right text-muted tabular">{stats.solved} solved</span>
      </div>
      {!stats.ok ? (
        <p className="text-xs text-danger" role="status">
          Last sync failed{stats.error ? `: ${stats.error}` : ""}.
          {stats.fetchedAt ? ` Showing numbers from ${timeAgo(stats.fetchedAt)}.` : ""}
        </p>
      ) : null}
    </li>
  );
}

/** Every judge gets a row: connected ones show their numbers, the rest offer to add a handle. */
export function JudgeCards({ member, onAdd }: { member: DsaMember; onAdd?: () => void }) {
  const missing = JUDGES.filter((judge) => !member.judges.some((stats) => stats.platform === judge));
  return (
    <ul className="divide-y divide-line">
      {member.judges.map((stats) => <JudgeCard key={stats.platform} stats={stats} />)}
      {onAdd
        ? missing.map((judge) => (
            <li key={judge}>
              <button type="button" onClick={onAdd} data-testid={`add-handle-${judge}`}
                className="flex min-h-12 w-full items-center gap-3 py-3 text-left text-sm text-muted hover:text-chalk">
                <PlusIcon size={16} />
                Add your {JUDGE_NAME[judge]} handle
              </button>
            </li>
          ))
        : null}
    </ul>
  );
}
