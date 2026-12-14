"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { haptic } from "@/lib/client/motion";
import { ErrorNote } from "@/components/ui";
import type { ProblemEntry } from "@/lib/types";
import { DIFFICULTY_COLOR, JUDGE_NAME } from "./format";

const STAGES = ["First look", "Day 3 recap", "Week recap", "Month recap"];

function Difficulty({ value }: { value: ProblemEntry["difficulty"] }) {
  if (value === "unknown") return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[value] }} />
      {value}
    </span>
  );
}

function Title({ problem }: { problem: ProblemEntry }) {
  if (!problem.url) return <span className="truncate font-medium text-chalk">{problem.title}</span>;
  return (
    <a href={problem.url} target="_blank" rel="noreferrer" className="truncate font-medium text-chalk hover:underline">
      {problem.title}
    </a>
  );
}

export function RevisionQueue({
  due,
  onRevised,
}: {
  due: ProblemEntry[];
  onRevised: (updated: ProblemEntry) => void;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function revise(problem: ProblemEntry, how: "done" | "again") {
    setBusy(problem.id);
    setError(null);
    try {
      const updated = await api.reviseProblem(problem.id, how);
      haptic(how === "done" ? "success" : "tap");
      onRevised(updated);
    } catch (caught) {
      setError(`Couldn't save the revision: ${errorMessage(caught)}`);
    } finally {
      setBusy(null);
    }
  }

  if (due.length === 0) {
    return <p className="py-3 text-sm text-muted">Nothing due. Everything you logged is still fresh.</p>;
  }
  return (
    <div className="space-y-2">
      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}
      <ul className="divide-y divide-line">
        {due.map((problem) => (
          <li key={problem.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3" data-testid="revision-row">
            <div className="flex min-w-0 flex-1 basis-48 flex-col">
              <Title problem={problem} />
              <span className="text-xs text-faint">
                {STAGES[problem.revisitStage] ?? "Recap"} · solved {formatShortDate(problem.solvedOn)}
              </span>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" className="btn-ghost min-h-11" disabled={busy === problem.id}
                onClick={() => void revise(problem, "again")} data-testid="revision-again">
                Again
              </button>
              <button type="button" className="btn-primary" disabled={busy === problem.id}
                onClick={() => void revise(problem, "done")} data-testid="revision-done">
                Done
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProblemLog({ problems, limit = 8 }: { problems: ProblemEntry[]; limit?: number }) {
  if (problems.length === 0) {
    return <p className="py-3 text-sm text-muted">Log the ones worth remembering. They come back for revision.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {problems.slice(0, limit).map((problem) => (
        <li key={problem.id} className="flex items-center gap-3 py-3" data-testid="problem-row">
          <div className="flex min-w-0 flex-1 flex-col">
            <Title problem={problem} />
            <span className="truncate text-xs text-faint">
              {JUDGE_NAME[problem.platform]} · {formatShortDate(problem.solvedOn)}
              {problem.topics.length ? ` · ${problem.topics.join(", ")}` : ""}
            </span>
          </div>
          <Difficulty value={problem.difficulty} />
        </li>
      ))}
    </ul>
  );
}

export function TopicCoverage({ problems, color }: { problems: ProblemEntry[]; color: string }) {
  const counts = new Map<string, number>();
  for (const problem of problems) {
    for (const topic of problem.topics) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (rows.length === 0) {
    return <p className="py-3 text-sm text-muted">Tag logged problems with topics to see where you are strong.</p>;
  }
  const peak = rows[0][1];
  return (
    <ul className="space-y-2.5">
      {rows.map(([topic, count]) => (
        <li key={topic} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate text-soft">{topic}</span>
          <span className="h-2 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${(count / peak) * 100}%`, backgroundColor: color }} />
          </span>
          <span className="text-right text-xs text-muted tabular">{count}</span>
        </li>
      ))}
    </ul>
  );
}
