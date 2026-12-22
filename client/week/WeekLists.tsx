"use client";

import type { Deadline, Note, ClassSlot, UserId } from "@/shared/types";
import { WEEKDAYS } from "./weekAgenda";

type Who = UserId | "both";

const ROW_BUTTON = "btn-link min-w-[44px] justify-end shrink-0";
const PAST_SUMMARY =
  "flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite";

export function ClassList({
  classes,
  labelWho,
  onEdit,
}: {
  classes: ClassSlot[];
  labelWho: (w: Who) => string;
  onEdit: (c: ClassSlot) => void;
}) {
  if (classes.length === 0) return <p className="meta">No classes.</p>;
  const sorted = [...classes].sort(
    (a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start) || a.id - b.id,
  );
  return (
    <ul className="space-y-2">
      {sorted.map((c) => (
        <li key={c.id} className="flex items-start justify-between gap-3 border-b border-rule pb-2">
          <div className="min-w-0">
            <p className="text-[0.9375rem] text-ink break-words">
              {c.title}{" "}
              <span className="meta">
                · {WEEKDAYS[c.weekday - 1]} {c.start}–{c.end}
              </span>
            </p>
            <p className="meta">
              {labelWho(c.who)}
              {c.location ? ` · ${c.location}` : ""}
            </p>
          </div>
          <button type="button" className={ROW_BUTTON} onClick={() => onEdit(c)}>
            Edit
          </button>
        </li>
      ))}
    </ul>
  );
}

function DeadlineRow({
  d,
  labelWho,
  onEdit,
}: {
  d: Deadline;
  labelWho: (w: Who) => string;
  onEdit: () => void;
}) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-rule pb-2">
      <div className="min-w-0">
        <p className="text-[0.9375rem] text-ink break-words">
          {d.title}
          {d.isEstimate ? " (estimated)" : ""}
        </p>
        <p className="meta">
          {d.date} · {labelWho(d.who)}
        </p>
      </div>
      <button type="button" className={ROW_BUTTON} onClick={onEdit}>
        Edit
      </button>
    </li>
  );
}

/** Upcoming deadlines first; past ones fold away under their own summary. */
export function DeadlineList({
  upcoming,
  past,
  labelWho,
  onEdit,
}: {
  upcoming: Deadline[];
  past: Deadline[];
  labelWho: (w: Who) => string;
  onEdit: (d: Deadline) => void;
}) {
  if (upcoming.length === 0 && past.length === 0) return <p className="meta">No deadlines.</p>;
  const rows = (list: Deadline[]) =>
    list.map((d) => <DeadlineRow key={d.id} d={d} labelWho={labelWho} onEdit={() => onEdit(d)} />);
  return (
    <div className="space-y-3">
      <ul className="space-y-2">{rows(upcoming)}</ul>
      {past.length > 0 ? (
        <details>
          <summary className={PAST_SUMMARY}>Past deadlines ({past.length})</summary>
          <ul className="mt-2 space-y-2">{rows(past)}</ul>
        </details>
      ) : null}
    </div>
  );
}

export function NoteList({
  notes,
  meId,
  partnerName,
  onOpen,
}: {
  notes: Note[];
  meId: UserId;
  partnerName: string;
  onOpen: (n: Note) => void;
}) {
  if (notes.length === 0) return <p className="meta">No notes.</p>;
  const sorted = [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  return (
    <ul className="space-y-2">
      {sorted.map((n) => (
        <li key={n.id} className="border-b border-rule pb-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[0.9375rem] text-ink break-words">
                {n.title || "Untitled note"}
                {n.pinned ? " (pinned)" : ""}
              </p>
              <p className="meta">Updated by {n.updatedBy === meId ? "you" : partnerName}</p>
            </div>
            <button type="button" className={ROW_BUTTON} onClick={() => onOpen(n)}>
              Open
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
