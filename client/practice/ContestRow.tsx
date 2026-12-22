"use client";

import type { Contest, UserId } from "@/shared/types";
import { platformName } from "./SolvePicker";
import { formatZoneDateTime } from "./practiceFormat";
import { formatCountdown, formatDuration, hasStarted, minutesUntil } from "./contestClock";
import { SeatMarks } from "./SeatMarks";
import { useCrossing } from "./useCrossing";

export type RowError = { id: string; text: string; targetGoing: boolean; retry: boolean };

function Outward() {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-1 inline h-3 w-3 align-baseline">
      <path d="M4 2h6v6M10 2 3 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function whoIsGoing(going: UserId[], me: UserId, partner: string): string {
  const mine = going.includes(me);
  const theirs = going.some((u) => u !== me);
  if (mine && theirs) return "Us against the world · Both going";
  if (mine) return "You’re going";
  if (theirs) return `${partner} is going`;
  return "No one joined yet";
}

/** One upcoming contest: link, local start and length, countdown on the nearest, and the plan. */
export function ContestRow({
  c,
  me,
  partner,
  timeZone,
  minute,
  nearest,
  busy,
  err,
  reduced,
  onToggle,
}: {
  c: Contest;
  me: UserId;
  partner: string;
  timeZone: string;
  /** Current minute on the corrected clock; null before the page has mounted. */
  minute: number | null;
  nearest: boolean;
  busy: boolean;
  err: RowError | null;
  reduced: boolean;
  onToggle: (c: Contest, targetGoing: boolean) => void;
}) {
  const going = c.going.includes(me);
  const both = c.going.length >= 2;
  const seats = useCrossing(both, `${me}:${c.id}`);
  const started = hasStarted(c.startsAt, minute);
  const countdown =
    minute === null ? null : started ? "Started" : formatCountdown(minutesUntil(c.startsAt, minute));
  // Joining closes at the start; leaving stays possible so a plan can always be undone.
  const showToggle = going || !started;
  return (
    <li className="py-2">
      <a
        href={c.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[1rem] leading-[1.375rem] font-semibold text-ink underline underline-offset-2 break-words"
      >
        {c.name}
        <Outward />
        <span className="sr-only"> (opens {platformName(c.platform)})</span>
      </a>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="meta">
          {platformName(c.platform)} · {formatZoneDateTime(c.startsAt, timeZone)} ·{" "}
          {formatDuration(c.durationS)}
        </p>
        {nearest && countdown ? <p className="meta font-semibold text-ink">{countdown}</p> : null}
      </div>
      <div className="mt-1 flex min-h-[44px] flex-wrap items-center justify-between gap-x-3">
        <p className={both ? "flex items-center gap-2 text-[0.9375rem] font-semibold text-ink" : "meta"}>
          {both ? <SeatMarks play={seats} reduced={reduced} /> : null}
          <span>{whoIsGoing(c.going, me, partner)}</span>
        </p>
        {showToggle ? (
          <button
            type="button"
            className="btn-link min-h-[44px]"
            disabled={busy}
            aria-label={`${going ? "Leave plan" : "Join plan"} for ${c.name}`}
            onClick={() => onToggle(c, !going)}
          >
            {going ? "Leave plan" : "Join plan"}
          </button>
        ) : null}
      </div>
      {err ? (
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p role="alert" className="error-text">
            {err.text}
          </p>
          {err.retry ? (
            <button
              type="button"
              className="btn-link"
              disabled={busy}
              onClick={() => onToggle(c, err.targetGoing)}
            >
              Try again
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
