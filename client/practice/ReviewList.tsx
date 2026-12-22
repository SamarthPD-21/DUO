"use client";

import type { Problem } from "@/shared/types";
import { platformName } from "./SolvePicker";

/** Problems due for review, oldest due first, each with Done and Again. */
export function ReviewList({
  due,
  busyKey,
  onReview,
}: {
  due: Problem[];
  /** The busy key of the action in flight; a row's buttons are `rev-<id>`. */
  busyKey: string | null;
  onReview: (p: Problem, action: "done" | "again") => void;
}) {
  const sorted = [...due].sort((a, b) => (a.revisitOn ?? "").localeCompare(b.revisitOn ?? "") || a.id - b.id);
  return (
    <section className="space-y-2">
      <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Reviews</h2>
      <ul className="divide-y divide-rule border-y border-rule">
        {sorted.map((p) => (
          <li key={p.id} className="py-3">
            <p className="text-[1rem] text-ink break-words">{p.title}</p>
            <p className="meta mt-0.5">
              {platformName(p.platform)} · due {p.revisitOn ?? "now"}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn-ghost"
                disabled={busyKey === `rev-${p.id}`}
                onClick={() => onReview(p, "done")}
              >
                Done
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={busyKey === `rev-${p.id}`}
                onClick={() => onReview(p, "again")}
              >
                Again
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
