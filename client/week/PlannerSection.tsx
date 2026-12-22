"use client";

import { useId, useState } from "react";
import { FirstFew } from "@/client/ui/FirstFew";
import { Chevron } from "./WeekArt";

/** One tappable record: what it is, a line about it, and optionally when. */
export function RecordRow({
  title,
  meta,
  aside,
  quiet = false,
  onOpen,
}: {
  title: string;
  meta: React.ReactNode;
  aside?: React.ReactNode;
  /** Finished or past, so it steps back. */
  quiet?: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        className="grid min-h-[52px] w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 py-2 text-left hover:bg-tint/60"
        onClick={onOpen}
      >
        <span className="min-w-0">
          <span className={`block break-words ${quiet ? "text-graphite" : "text-ink"}`}>{title}</span>
          <span className="meta flex min-w-0 items-center gap-1.5">{meta}</span>
        </span>
        <span className="text-right text-[0.875rem]">{aside}</span>
        <Chevron className="text-graphite" />
      </button>
    </li>
  );
}

/** A titled list on Week showing its first few records, with one button to add another. */
export function PlannerSection({
  title,
  noun,
  addLabel,
  onAdd,
  empty,
  intro,
  rows,
  children,
}: {
  title: string;
  noun: string;
  addLabel: string;
  onAdd: () => void;
  /** Shown when there is nothing yet. */
  empty: string;
  intro?: React.ReactNode;
  rows: React.ReactNode[];
  children?: React.ReactNode;
}) {
  const heading = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <section aria-labelledby={heading}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={heading} className="text-[1.125rem] leading-6 font-semibold text-ink">
          {title}
        </h2>
        <button
          type="button"
          className="btn-link justify-end text-[0.9375rem]!"
          aria-label={addLabel}
          onClick={() => {
            // The new record may sort below the first few, so show them all.
            setExpanded(true);
            onAdd();
          }}
        >
          Add
        </button>
      </div>
      {intro}
      {rows.length === 0 ? (
        <p className="meta pb-2">{empty}</p>
      ) : (
        <FirstFew
          noun={noun}
          expanded={expanded}
          onExpand={setExpanded}
          className="divide-y divide-rule border-y border-rule"
        >
          {rows}
        </FirstFew>
      )}
      {children}
    </section>
  );
}
