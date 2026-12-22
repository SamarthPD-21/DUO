"use client";

import type { Solve, JudgeStats } from "@/shared/types";
import { FirstFew } from "@/client/ui/FirstFew";
import { platformName } from "./SolvePicker";
import { ratingNote } from "./ratingContext";

const INITIAL = 2;

export function sourceLabel(s: Solve["source"]): string {
  if (s === "accepted") return "Accepted";
  if (s === "estimated") return "Estimated";
  return "Logged";
}

function SolveTitle({ s }: { s: Solve }) {
  if (!s.url) return <p className="text-[1.0625rem] leading-6 text-ink break-words">{s.title}</p>;
  return (
    <a
      className="text-[1.0625rem] leading-6 text-ink underline underline-offset-2 break-words"
      href={s.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {s.title}
    </a>
  );
}

/**
 * The viewer's solves for the day, newest first: two at first, then all of them on request.
 * On today only, the newest rated accept carries the viewer's own rating for that judge.
 */
export function TodaySolves({
  solves,
  judges,
  timeZone,
  withRating,
  expanded,
  onExpand,
}: {
  solves: Solve[];
  judges: JudgeStats[];
  timeZone: string;
  withRating: boolean;
  expanded: boolean;
  onExpand: (open: boolean) => void;
}) {
  const rating = withRating ? ratingNote(solves, judges, timeZone) : null;
  return (
    <FirstFew limit={INITIAL} noun="solves" expanded={expanded} onExpand={onExpand} className="space-y-2">
      {solves.map((s, i) => (
        <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="py-1">
          <div className="flex items-baseline justify-between gap-3">
            <SolveTitle s={s} />
            <span className="meta shrink-0">{sourceLabel(s.source)}</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="meta">
              {platformName(s.platform)}
              {s.difficulty ? ` ${s.difficulty}` : ""}
            </p>
            {rating?.solveIndex === i ? (
              <p className="meta text-ink">
                {rating.label}
                {rating.cached ? <span className="text-graphite"> · {rating.cached}</span> : null}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </FirstFew>
  );
}
