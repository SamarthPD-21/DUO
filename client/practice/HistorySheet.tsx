"use client";

import Link from "next/link";
import { useState } from "react";
import type { Me, PracticeHistory, UserId } from "@/shared/types";
import { api } from "@/client/core/api";
import { formatLongDate } from "@/client/core/dates";
import { useLive } from "@/client/core/live";
import { Sheet } from "@/client/ui/Sheet";
import { StaleNotice } from "@/client/ui/StaleNotice";
import { HistoryGrid } from "./HistoryGrid";
import { dayBreakdown, dayWord, runLabel, summarize } from "./historyStats";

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

const load = (signal: AbortSignal): Promise<PracticeHistory | null> => api.practiceHistory(signal);

/** Mounted only while the sheet is open, so the history is read only when someone looks at it. */
function History({ me }: { me: Me }) {
  const { data, stale, refresh } = useLive(null, load);
  const [asList, setAsList] = useState(false);
  const names = { [me.id]: "You", [me.partner.id]: me.partner.nickname } as Record<UserId, string>;

  if (!data) {
    return stale ? (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="error-text">
          Couldn’t load history.
        </p>
        <button type="button" className="btn-link" onClick={() => void refresh()}>
          Try again
        </button>
      </div>
    ) : (
      <p role="status" className="meta">
        Loading history…
      </p>
    );
  }

  return (
    <>
      <StaleNotice stale={stale} onRetry={refresh} />
      <Summary history={data} me={me.id} nick={me.partner.nickname} />
      {summarize(data, me.id).empty ? (
        <p className="meta">Your first solve will appear here.</p>
      ) : (
        <>
          <button
            type="button"
            className="btn-link"
            aria-pressed={asList}
            onClick={() => setAsList((list) => !list)}
          >
            Show as list
          </button>
          {asList ? <DayList history={data} names={names} /> : <HistoryGrid days={data.days} names={names} />}
        </>
      )}
      <p className="meta">
        Judge solves count from when a handle was connected and can miss some. Logged problems always count.
      </p>
    </>
  );
}

/** The last four weeks of practice: a summary, then a chart or a list of the same days. */
export function HistorySheet({ open, onClose, me }: { open: boolean; onClose: () => void; me: Me }) {
  return (
    <Sheet open={open} title="History" onClose={onClose}>
      <div className="space-y-4">
        <History me={me} />
      </div>
    </Sheet>
  );
}
