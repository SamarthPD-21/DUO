"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError, isAbort } from "@/client/core/api";
import { formatLongDate } from "@/client/core/dates";
import { StaleNotice } from "@/client/ui/StaleNotice";
import type { Practice, Problem } from "@/shared/types";
import { ContestList } from "./ContestList";
import { HistorySheet } from "./HistorySheet";
import { JudgeStatus } from "./JudgeStatus";
import { LogProblemSheet } from "./LogProblemSheet";
import { PracticeSummary } from "./PracticeSummary";
import { ProblemLogSheet } from "./ProblemLogSheet";
import { ReviewList } from "./ReviewList";
import { SettingsSheet } from "./SettingsSheet";
import { TodaySolves } from "./TodaySolves";
import { usePracticeData } from "./usePracticeData";

const HEADING = "text-[1.25rem] leading-[1.625rem] font-semibold text-ink";
const COLUMNS =
  "space-y-6 min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,560fr)_minmax(0,368fr)] min-[1180px]:items-start min-[1180px]:gap-8 min-[1180px]:space-y-0";

function problemWith(error: unknown) {
  if (error instanceof ApiError && error.code === "conflict")
    return "This changed somewhere else. Reload and try again.";
  if (error instanceof ApiError && error.code === "limited")
    return `Try again in ${error.retryAfter ?? 60} seconds.`;
  return "Couldn’t save. Try again.";
}

type OpenSheet = "settings" | "log" | "problems" | "history" | null;

export function PracticePage({ initial }: { initial: Practice }) {
  const { data, skew, stale, refresh, settingsSaved } = usePracticeData(initial);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [busy, setBusy] = useState<"sync" | number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [allContests, setAllContests] = useState(false);
  const [allSolves, setAllSolves] = useState(false);

  const { me, date } = data;
  const mine = data.members[me.id];
  const isToday = date === me.today;
  const isFuture = date > me.today;
  const close = () => setSheet(null);

  /** Runs one change, marking `what` busy, then refreshes. */
  async function run(what: "sync" | number, change: () => Promise<unknown>, done?: string) {
    setBusy(what);
    setNotice(null);
    try {
      await change();
      await refresh();
      if (done) setNotice({ ok: true, text: done });
    } catch (error) {
      if (!isAbort(error)) setNotice({ ok: false, text: problemWith(error) });
    } finally {
      setBusy(null);
    }
  }

  const review = (problem: Problem, action: "done" | "again") =>
    void run(problem.id, () => api.reviewProblem(problem.id, action, problem.revisitStage));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">
            {isToday ? "Practice" : formatLongDate(date)}
          </h1>
          {isToday ? null : (
            <Link href="/practice" className="btn-link">
              Today
            </Link>
          )}
        </div>
        <button type="button" className="btn-link" onClick={() => setSheet("history")}>
          History
        </button>
      </div>
      {isFuture ? <p className="meta">Future day. Contests only.</p> : null}

      <div className={COLUMNS}>
        <div className="space-y-6">
          {isFuture ? null : (
            <PracticeSummary
              data={data}
              isToday={isToday}
              isPast={date < me.today}
              onConnect={() => setSheet("settings")}
              onLog={() => setSheet("log")}
            />
          )}
          {notice ? (
            <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "meta text-pine" : "error-text"}>
              {notice.text}
            </p>
          ) : null}
          <StaleNotice stale={stale} onRetry={refresh} />

          {!isFuture && data.due.length > 0 ? (
            <ReviewList
              due={data.due}
              today={me.today}
              busyId={typeof busy === "number" ? busy : null}
              onReview={review}
            />
          ) : null}

          {isFuture ? null : (
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className={HEADING}>{isToday ? "Today’s solves" : `${formatLongDate(date)} solves`}</h2>
                <button
                  type="button"
                  className="btn-link"
                  aria-label="Open problem log"
                  onClick={() => setSheet("problems")}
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
                  timeZone={me.timeZone}
                  withRating={isToday}
                  expanded={allSolves}
                  onExpand={setAllSolves}
                />
              )}
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={HEADING}>Contests</h2>
              <button type="button" className="btn-link" onClick={() => setAllContests((all) => !all)}>
                {allContests ? "Show fewer" : "Show 14 days"}
              </button>
            </div>
            <ContestList
              contests={data.contests}
              limit={allContests ? 99 : 2}
              me={me.id}
              partnerNickname={me.partner.nickname}
              timeZone={me.timeZone}
              skew={skew}
              onChange={refresh}
            />
          </section>
          {isFuture ? null : (
            <JudgeStatus
              judges={data.judges}
              feeds={data.feeds}
              timeZone={me.timeZone}
              syncing={busy === "sync"}
              onSettings={() => setSheet("settings")}
              onSync={() => void run("sync", () => api.sync(true), "Sync requested.")}
            />
          )}
        </div>
      </div>

      <HistorySheet open={sheet === "history"} onClose={close} me={me} />
      <ProblemLogSheet open={sheet === "problems"} onClose={close} today={me.today} onChanged={refresh} />
      {sheet === "settings" ? (
        <SettingsSheet
          open
          onClose={close}
          judges={data.judges}
          target={mine.target}
          onSaved={settingsSaved}
        />
      ) : null}
      {sheet === "log" ? (
        <LogProblemSheet
          date={date}
          onClose={close}
          onSaved={async () => {
            await refresh();
            // Show every solve after logging one, so the new entry is in view.
            setAllSolves(true);
          }}
        />
      ) : null}
    </div>
  );
}
