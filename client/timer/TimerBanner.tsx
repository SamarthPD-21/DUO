"use client";

import { useState } from "react";
import type { Me } from "@/shared/types";
import { formatClock } from "./timerState";
import { pauseTimer, resumeTimer } from "./focusTimer";
import { useFocusTimer } from "./timerStore";
import { endBreak } from "./pomodoro";
import { useCalmMotion } from "@/client/core/motion";
import { modeLabel, timerView } from "./timerView";
import { useNow } from "@/client/core/useNow";
import { PomodoroOffer } from "./PomodoroOffer";
import { TimerRing } from "./TimerRing";
import { cn } from "@/client/core/cn";
import { TimerDiscardDialog, TimerNotices, timerSaveAction, timerStatusLabel } from "./TimerParts";

const ACTION =
  "inline-flex min-h-[40px] items-center rounded-[var(--radius-action,10px)] px-3 text-[0.875rem] font-semibold";
const PRIMARY = cn(ACTION, "bg-pine text-paper hover:opacity-90");
const SECONDARY = cn(ACTION, "border border-rule bg-[var(--color-sheet)] text-ink hover:border-pine");

/** Compact view of the shared focus timer on Practice and Week (Today has its own quick timer). */
export function TimerBanner({ me }: { me: Me }) {
  const s = useFocusTimer(me.id);
  const now = useNow(1000);
  const { reduced } = useCalmMotion();
  const [confirm, setConfirm] = useState(false);
  const timer = s.timer;
  if (!timer) {
    return (
      <div className="mb-4 border border-rule px-3 py-2 empty:hidden">
        <PomodoroOffer owner={me.id} date={me.today} compact />
      </div>
    );
  }
  const view = timerView(timer, now);
  const rem = view.remaining;
  const locked = Boolean(s.pending || s.savingId);
  const saving = Boolean(s.savingId);
  const save = timerSaveAction(s, "Save");
  const onBreak = view.kind === "break";

  return (
    <div
      className={cn("mb-4 space-y-1 rounded-2xl px-3 py-2", me.id === "samu" ? "tint-samu" : "tint-sansu")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-[0.9375rem] text-ink">
          <TimerRing
            owner={me.id}
            progress={view.progress}
            running={timer.running && rem > 0 && !locked}
            reduced={reduced}
            thin
            className="h-9 w-9 shrink-0"
          />
          <p>
            <span className="font-semibold">{modeLabel(timer)}</span>{" "}
            <span role="timer" className="tabular-nums" aria-label={view.aria}>
              {formatClock(view.shown)}
            </span>{" "}
            <span className="meta" aria-live="polite">
              {timerStatusLabel(s, rem)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!locked && timer.running && rem > 0 ? (
            <button type="button" className={SECONDARY} onClick={pauseTimer}>
              Pause
            </button>
          ) : null}
          {!locked && !timer.running && rem > 0 ? (
            <button type="button" className={SECONDARY} onClick={resumeTimer}>
              Resume
            </button>
          ) : null}
          {onBreak ? (
            <button type="button" className={SECONDARY} onClick={endBreak}>
              End break
            </button>
          ) : (
            <>
              <button type="button" className={PRIMARY} disabled={saving} onClick={() => void save.run()}>
                {save.label}
              </button>
              <button
                type="button"
                className="btn-link text-[0.8125rem] text-graphite"
                disabled={saving}
                onClick={() => setConfirm(true)}
              >
                Discard
              </button>
            </>
          )}
        </div>
      </div>
      <TimerNotices s={s} />
      <TimerDiscardDialog open={confirm} onDone={() => setConfirm(false)} />
    </div>
  );
}
