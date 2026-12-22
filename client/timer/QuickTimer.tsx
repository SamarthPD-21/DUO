"use client";

import { useState } from "react";
import type { Day } from "@/shared/types";
import { useCalmMotion } from "@/client/core/motion";
import { useNow } from "@/client/core/useNow";
import { formatClock } from "./timerState";
import { modeLabel, timerView } from "./timerView";
import { pauseTimer, resumeTimer, saveTimerFocus, startTimer } from "./focusTimer";
import { useFocusTimer } from "./timerStore";
import { cn } from "@/client/core/cn";
import { TimerRing } from "./TimerRing";
import { PomodoroOffer } from "./PomodoroOffer";
import { TimerDiscardDialog, TimerNotices } from "./TimerParts";

const ACTION =
  "inline-flex min-h-[44px] items-center rounded-[var(--radius-action,10px)] px-3 text-[0.875rem] font-semibold";
const PRIMARY = cn(ACTION, "bg-pine text-paper hover:opacity-90");
const SECONDARY = cn(ACTION, "border border-rule bg-[var(--color-sheet)] text-ink hover:border-pine");

/**
 * A one-tap focus timer inside My list. Idle, it offers a stopwatch and a way into the full
 * Focus sheet. Running, it shows a small ring in the owner's colour, the time, what is running
 * and the next sensible actions. Every state is also said in text.
 */
export function QuickTimer({ day, onOpenFocus }: { day: Day; onOpenFocus: () => void }) {
  const s = useFocusTimer(day.me.id);
  const now = useNow(1000);
  const { reduced } = useCalmMotion();
  const [confirm, setConfirm] = useState(false);
  const owner = day.me.id;
  const timer = s.timer;
  const locked = Boolean(s.pending || s.savingId);
  const tint = owner === "samu" ? "tint-samu" : "tint-sansu";

  if (!timer) {
    return (
      <div className="space-y-2">
        <PomodoroOffer owner={owner} date={day.date} compact />
        <div className={cn("flex items-center gap-3 rounded-2xl px-3 py-2", tint)}>
          <TimerRing
            owner={owner}
            progress={0}
            running={false}
            reduced={reduced}
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] font-semibold text-ink">Ready to focus?</p>
            <p className="meta">Start a stopwatch, or pick a length.</p>
          </div>
          <button
            type="button"
            className={PRIMARY}
            aria-label="Start focus stopwatch"
            onClick={() =>
              startTimer({ owner, date: day.date, trackId: null, taskId: null, minutes: 1, mode: "countup" })
            }
          >
            Start
          </button>
          <button type="button" className="btn-link text-[0.875rem]" onClick={onOpenFocus}>
            Options
          </button>
        </div>
      </div>
    );
  }

  const view = timerView(timer, now);
  const isBreak = view.kind === "break";
  const status = locked ? "Saving…" : timer.running ? "Running" : "Paused";
  const lap = view.kind === "stopwatch" && view.lap > 1 ? ` · lap ${view.lap}` : "";
  // A small ring would barely move over a 25-minute lap, so a stopwatch sweeps once a minute here.
  const ringProgress = view.kind === "stopwatch" ? (view.shown % 60) / 60 : view.progress;
  return (
    <div className="space-y-1">
      <div
        className={cn("flex items-center gap-3 rounded-2xl px-3 py-2", tint)}
        aria-label={`${modeLabel(timer)} timer`}
      >
        <TimerRing
          owner={owner}
          progress={ringProgress}
          running={timer.running}
          reduced={reduced}
          thin
          className="h-11 w-11 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p
            role="timer"
            aria-label={view.aria}
            className="text-[1.25rem] leading-none font-semibold tabular-nums text-ink"
          >
            {formatClock(view.shown)}
          </p>
          <p className="meta" aria-live="polite">
            {modeLabel(timer)}
            {lap} · {status}
          </p>
        </div>
        <button
          type="button"
          className={SECONDARY}
          disabled={locked}
          onClick={timer.running ? pauseTimer : resumeTimer}
          aria-label={timer.running ? "Pause focus timer" : "Resume focus timer"}
        >
          {timer.running ? "Pause" : "Resume"}
        </button>
        {isBreak ? (
          <button type="button" className="btn-link text-[0.875rem]" onClick={onOpenFocus}>
            Open
          </button>
        ) : (
          <button
            type="button"
            className={PRIMARY}
            disabled={locked}
            onClick={() => void saveTimerFocus()}
            aria-label={view.kind === "stopwatch" ? "Finish and save focus session" : "Save focus session"}
          >
            {view.kind === "stopwatch" ? "Finish" : "Save"}
          </button>
        )}
      </div>
      <div className="flex items-start justify-between gap-3 px-1">
        <TimerNotices s={s} />
        {!isBreak ? (
          <button
            type="button"
            className="btn-link ml-auto text-[0.8125rem] text-graphite"
            disabled={locked}
            onClick={() => setConfirm(true)}
          >
            Discard
          </button>
        ) : null}
      </div>
      <TimerDiscardDialog open={confirm} onDone={() => setConfirm(false)} />
    </div>
  );
}
