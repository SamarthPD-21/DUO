"use client";

import { useState } from "react";
import { sayDue } from "@/client/core/dates";
import { FirstFew } from "@/client/ui/FirstFew";
import type { IsoDate, Problem } from "@/shared/types";
import { platformName } from "./SolvePicker";

const ACTION = "btn-ghost px-3! text-[0.875rem]!";

/** Problems to look at again, longest overdue first, each settled with one tap. */
export function ReviewList({
  due,
  today,
  busyId,
  onReview,
}: {
  due: Problem[];
  today: IsoDate;
  /** The problem whose answer is being saved. */
  busyId: number | null;
  onReview: (problem: Problem, action: "done" | "again") => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const dueOn = (problem: Problem) => problem.revisitOn ?? today;
  const sorted = [...due].sort((a, b) => dueOn(a).localeCompare(dueOn(b)) || a.id - b.id);
  return (
    <section aria-label="Reviews" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Reviews</h2>
        <p className="meta">Still remember these?</p>
      </div>
      <FirstFew
        noun="reviews"
        expanded={expanded}
        onExpand={setExpanded}
        className="divide-y divide-rule border-y border-rule"
      >
        {sorted.map((problem) => (
          <li key={problem.id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="leading-6 break-words text-ink">{problem.title}</p>
              <p className="meta">
                {platformName(problem.platform)} · {sayDue(dueOn(problem), today)}
              </p>
            </div>
            {(["done", "again"] as const).map((action) => (
              <button
                key={action}
                type="button"
                className={ACTION}
                disabled={busyId === problem.id}
                aria-label={`${action === "done" ? "Done" : "Again"}: ${problem.title}`}
                onClick={() => onReview(problem, action)}
              >
                {action === "done" ? "Done" : "Again"}
              </button>
            ))}
          </li>
        ))}
      </FirstFew>
    </section>
  );
}
