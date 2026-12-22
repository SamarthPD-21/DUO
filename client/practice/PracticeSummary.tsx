"use client";

import { useState } from "react";
import type { Practice } from "@/shared/types";
import { useCalmMotion } from "@/client/core/motion";
import { platformName, SolvePicker } from "./SolvePicker";
import { PairBrackets } from "./PairBrackets";
import { formatZoneDateTime } from "./practiceFormat";
import { failedSyncs } from "./ratingContext";
import { SolvesBreakdown } from "./SolvesBreakdown";
import { useCrossing } from "./useCrossing";

export const SHEET = "raised p-4";

function breakdown(estimated: number, logged: number): string {
  const parts: string[] = [];
  if (estimated > 0) parts.push(`${estimated} estimated`);
  if (logged > 0) parts.push(`${logged} logged`);
  return parts.join(" · ");
}

export function AlertIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0 text-clay">
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 4.6v4.2M8 11.3v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The shared summary: the viewer's count against the target, the partner's actual count, the
 * joint moment when both have solved, and the two ways to add a solve.
 */
export function PracticeSummary({
  data,
  isToday,
  isPast,
  onConnect,
  onLog,
  children,
}: {
  data: Practice;
  isToday: boolean;
  isPast: boolean;
  onConnect: () => void;
  onLog: () => void;
  /** Errors and notices for the actions in this card. */
  children?: React.ReactNode;
}) {
  const { reduced } = useCalmMotion();
  const [open, setOpen] = useState(false);
  const me = data.me.id;
  const nick = data.me.partner.nickname;
  const mine = data.members[me];
  const partner = data.members[data.me.partner.id];
  const joint = mine.solved > 0 && partner.solved > 0;
  const play = useCrossing(joint, `${me}:${data.date}`);
  const failed = failedSyncs(data.judges);
  const mineNote = breakdown(mine.estimated, mine.logged);
  const partnerNote = breakdown(partner.estimated, partner.logged);
  const toggle = joint ? "See solves" : partner.solved > 0 ? `View ${nick}’s solves` : null;

  return (
    <section aria-label="Today’s practice" className={SHEET}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ink">
            <span className="text-[2.5rem] leading-[2.625rem] font-bold tabular-nums">{mine.solved}</span>{" "}
            <span className="text-[1.0625rem] leading-6">
              of {mine.target} solved{isPast ? " · current target" : ""}
            </span>
          </p>
          {mineNote ? <p className="meta">{mineNote}</p> : null}
          <p className="mt-1 text-[0.9375rem] text-ink">
            {nick} · {partner.solved} solved
            {partnerNote ? <span className="meta"> · {partnerNote}</span> : null}
          </p>
        </div>
        <PairBrackets joint={joint} play={play} reduced={reduced} />
      </div>

      {failed.map((j) => (
        <p key={j.platform} className="mt-2 flex gap-2 text-[0.875rem] leading-5 text-ink">
          <AlertIcon />
          <span>
            {platformName(j.platform)} didn’t sync, so this count may be behind.
            {j.lastGoodAt ? ` Last good sync ${formatZoneDateTime(j.lastGoodAt, data.me.timeZone)}.` : ""}
          </span>
        </p>
      ))}

      <div className="mt-2 flex min-h-[44px] flex-wrap items-center justify-between gap-x-3">
        <p role="status" className="text-[0.9375rem] font-semibold text-ink">
          {joint ? (isToday ? "You both solved today" : "You both solved this day") : ""}
        </p>
        {toggle ? (
          <button
            type="button"
            className="btn-link min-h-[44px]"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Hide solves" : toggle}
          </button>
        ) : null}
      </div>
      {open && toggle ? (
        <div className="mt-1 space-y-3">
          {joint ? (
            <div>
              <p className="meta font-semibold">You</p>
              <SolvesBreakdown solves={mine.solves} />
            </div>
          ) : null}
          <div>
            <p className="meta font-semibold">{nick}</p>
            <SolvesBreakdown solves={partner.solves} />
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <SolvePicker connected={data.judges.map((j) => j.platform)} onConnect={onConnect} />
        <button type="button" className="btn-ghost" onClick={onLog}>
          Log problem
        </button>
      </div>
      {children}
    </section>
  );
}
