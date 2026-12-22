"use client";

import Link from "next/link";
import { useState } from "react";
import type { Practice, Problem } from "@/shared/types";
import { api, ApiError, isAbort } from "@/client/core/api";
import { formatLongDate } from "@/client/core/dates";
import { ContestList } from "./ContestList";
import { HistorySheet } from "./HistorySheet";
import { JudgeStatus } from "./JudgeStatus";
import { LogProblemSheet } from "./LogProblemSheet";
import { SettingsSheet } from "./SettingsSheet";
import { PracticeSummary } from "./PracticeSummary";
import { ProblemLogSheet } from "./ProblemLogSheet";
import { ReviewList } from "./ReviewList";
import { TodaySolves } from "./TodaySolves";
import { usePracticeData } from "./usePracticeData";

function errMsg(e: unknown) {
  if (e instanceof ApiError && e.code === "conflict")
    return "This changed somewhere else. Reload and try again.";
  if (e instanceof ApiError && e.code === "limited") return `Try again in ${e.retryAfter ?? 60} seconds.`;
  return "Couldn’t save. Try again.";
}

const HEADING = "text-[1.25rem] leading-[1.625rem] font-semibold text-ink";

/** A key that changes whenever either person's counts for the shown day change. */
function countsKey(data: Practice): string {
  const c = (m: Practice["members"]["samu"]) => `${m.solved}.${m.estimated}.${m.logged}`;
  return `${data.date}:${c(data.members.samu)}:${c(data.members.sansu)}`;
}

export function PracticePage({
  initial,
  explicitDate = false,
}: {
  initial: Practice;
  explicitDate?: boolean;
}) {
  const { data, skew, error, setError, refresh, settingsSaved } = usePracticeData(initial, explicitDate);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [contestsOpen, setContestsOpen] = useState(false);
  const [logListOpen, setLogListOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [allSolves, setAllSolves] = useState(false);

  const me = data.me.id;
  const tz = data.me.timeZone;
  const mine = data.members[me];
  const date = data.date;
  const isToday = date === data.me.today;
  const isFuture = date > data.me.today;
  const isPast = date < data.me.today;

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (!isAbort(e)) setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  function review(p: Problem, action: "done" | "again") {
    void run(`rev-${p.id}`, async () => {
      await api.reviewProblem(p.id, action, p.revisitStage);
      await refresh();
    });
  }

  function sync() {
    void run("sync", async () => {
      await api.sync(true);
      await refresh();
      setNotice("Sync requested.");
    });
  }

  async function logged() {
    await refresh();
    // Show every solve after logging one, so the new entry is in view.
    setAllSolves(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">
            {isToday ? "Practice" : formatLongDate(date)}
          </h1>
          {!isToday ? (
            <Link href="/practice" className="btn-link">
              Today
            </Link>
          ) : null}
        </div>
        <button type="button" className="btn-link min-h-[44px]" onClick={() => setHistoryOpen(true)}>
          History
        </button>
      </div>
      {isFuture ? <p className="meta">Future day. Contests only.</p> : null}

      <div
        className="space-y-6 min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,560fr)_minmax(0,368fr)]
        min-[1180px]:items-start min-[1180px]:gap-8 min-[1180px]:space-y-0"
      >
        <div className="space-y-6">
          {!isFuture ? (
            <PracticeSummary
              data={data}
              isToday={isToday}
              isPast={isPast}
              onConnect={() => setSettingsOpen(true)}
              onLog={() => setLogOpen(true)}
            >
              {error ? (
                <p role="alert" className="error-text mt-2">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="meta mt-2 text-pine">
                  {notice}
                </p>
              ) : null}
            </PracticeSummary>
          ) : error ? (
            <p role="alert" className="error-text">
              {error}
            </p>
          ) : null}

          {!isFuture && data.due.length > 0 ? (
            <ReviewList due={data.due} busyKey={busy} onReview={review} />
          ) : null}

          {!isFuture ? (
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className={HEADING}>{isToday ? "Today’s solves" : `${formatLongDate(date)} solves`}</h2>
                <button
                  type="button"
                  className="btn-link"
                  aria-label="Open problem log"
                  onClick={() => setLogListOpen(true)}
                >
                  Problem log
                </button>
              </div>
              {mine.solves.length === 0 ? (
                <p className="meta">
                  {isToday ? "Start with one problem." : "No solves recorded for this day."}
                </p>
              ) : (
                <TodaySolves
                  solves={mine.solves}
                  judges={data.judges}
                  timeZone={tz}
                  withRating={isToday}
                  expanded={allSolves}
                  onExpand={setAllSolves}
                />
              )}
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={HEADING}>Contests</h2>
              <button type="button" className="btn-link" onClick={() => setContestsOpen((v) => !v)}>
                {contestsOpen ? "Show fewer" : "Show 14 days"}
              </button>
            </div>
            <ContestList
              contests={data.contests}
              limit={contestsOpen ? 99 : 2}
              me={me}
              partnerNickname={data.me.partner.nickname}
              timeZone={tz}
              skew={skew}
              onChange={refresh}
            />
          </section>

          {!isFuture ? (
            <JudgeStatus
              judges={data.judges}
              feeds={data.feeds}
              timeZone={tz}
              syncing={busy === "sync"}
              onSettings={() => setSettingsOpen(true)}
              onSync={sync}
            />
          ) : null}
        </div>
      </div>

      <HistorySheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        me={data.me}
        version={countsKey(data)}
      />
      {!isFuture ? (
        <>
          <SettingsSheet
            key={`settings-${settingsOpen}`}
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            judges={data.judges}
            target={mine.target}
            onSaved={settingsSaved}
          />
          <LogProblemSheet
            key={`log-${logOpen}-${date}`}
            open={logOpen}
            onClose={() => setLogOpen(false)}
            date={date}
            onSaved={logged}
          />
          <ProblemLogSheet open={logListOpen} onClose={() => setLogListOpen(false)} onChanged={refresh} />
        </>
      ) : null}
    </div>
  );
}
