"use client";

import Link from "next/link";
import { useState } from "react";
import type { Me, PracticeHistory, UserId } from "@/shared/types";
import { formatLongDate } from "@/client/core/dates";
import { Sheet } from "@/client/ui/Sheet";
import { HistoryGrid } from "./HistoryGrid";
import { dayBreakdown, dayWord, runLabel, summarize } from "./historyStats";
import { useHistory } from "./useHistory";

function Summary({ history, me, nick }: { history: PracticeHistory; me: UserId; nick: string }) {
  const s = summarize(history, me);
  return (
    <div className="space-y-1">
      <p className="text-[1.0625rem] leading-6 text-ink">
        {s.mine7 > 0
          ? `You practised ${s.mine7} of the last 7 days`
          : "A fresh week starts with one problem."}
      </p>
      {s.joint7 > 0 ? (
        <p className="text-[1.0625rem] leading-6 text-ink">{dayWord(s.joint7)} together</p>
      ) : null}
      {s.run ? <p className="meta">You · {runLabel(s.run)}</p> : null}
      {s.jointRun ? (
        <p className="meta">
          You and {nick} · {runLabel(s.jointRun)}
        </p>
      ) : null}
    </div>
  );
}

function DayList({ history, names }: { history: PracticeHistory; names: Record<UserId, string> }) {
  const days = [...history.days].reverse();
  return (
    <ul className="space-y-2">
      {days.map((d) => (
        <li key={d.date}>
          <Link href={`/practice?date=${d.date}`} className="btn-link min-h-[44px]">
            {formatLongDate(d.date)}
          </Link>
          <p className="meta">
            {names.samu}: {dayBreakdown(d.members.samu)}
          </p>
          <p className="meta">
            {names.sansu}: {dayBreakdown(d.members.sansu)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Practice history for the last four weeks, read only while this sheet is open. Opens on the
 * seven-day summary and any current run, then the chart or a text list of the same days.
 */
export function HistorySheet({
  open,
  onClose,
  me,
  version,
}: {
  open: boolean;
  onClose: () => void;
  me: Me;
  /** Changes whenever the page's counts change, so an open sheet reads again. */
  version: string;
}) {
  const { data, error, retry } = useHistory(open, `${me.id}:${me.today}`, version);
  const [asList, setAsList] = useState(false);
  const names = { [me.id]: "You", [me.partner.id]: me.partner.nickname } as Record<UserId, string>;
  const empty = data ? summarize(data, me.id).empty : false;

  return (
    <Sheet open={open} title="History" onClose={onClose}>
      <div className="space-y-4">
        {error ? (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="error-text">
              Couldn’t load history.
            </p>
            <button type="button" className="btn-link" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}
        {!data && !error ? (
          <p role="status" className="meta">
            Loading history…
          </p>
        ) : null}
        {data ? (
          <>
            <Summary history={data} me={me.id} nick={me.partner.nickname} />
            {empty ? (
              <p className="meta">Your first solve will appear here.</p>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-link min-h-[44px]"
                  aria-pressed={asList}
                  onClick={() => setAsList((v) => !v)}
                >
                  Show as list
                </button>
                {asList ? (
                  <DayList history={data} names={names} />
                ) : (
                  <HistoryGrid days={data.days} names={names} />
                )}
              </>
            )}
            <p className="meta">
              Judge solves count from when a handle was connected and can miss some. Logged problems always
              count.
            </p>
          </>
        ) : null}
      </div>
    </Sheet>
  );
}
