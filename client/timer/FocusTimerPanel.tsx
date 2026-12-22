"use client";

import { useEffect, useRef, useState } from "react";
import type { Day } from "@/shared/types";
import { formatClock } from "./timerState";
import { pauseTimer, resumeTimer, unlinkTimerTask } from "./focusTimer";
import { useFocusTimer } from "./timerStore";
import { POMO, endBreak, roundInSet } from "./pomodoro";
import { TIMER_FINISH_EVENT } from "./alerts";
import { modeLabel, timerView } from "./timerView";
import { useCalmMotion, useHeartBurst } from "@/client/core/motion";
import { useNow } from "@/client/core/useNow";
import { useSpaceToggle } from "./useTimerKeys";
import { TimerRing } from "./TimerRing";
import { TimerDiscardDialog, TimerNotices, timerSaveAction, timerStatusLabel } from "./TimerParts";
import { HeartFloat } from "@/client/ui/Hearts";

const CLOCK = "text-[2.75rem] leading-none font-semibold tabular-nums text-ink";

function RoundDots({ round }: { round: number }) {
  const at = roundInSet(round);
  return (
    <span aria-hidden="true" className="ml-1.5 inline-flex gap-1 align-middle">
      {Array.from({ length: POMO.rounds }, (_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < at ? "bg-ink" : "bg-rule"}`} />
      ))}
    </span>
  );
}

export function FocusTimerPanel({ day }: { day: Day }) {
  const s = useFocusTimer(day.me.id);
  const now = useNow(1000);
  const { reduced } = useCalmMotion();
  const { hearts, fire } = useHeartBurst("tick");
  const [confirm, setConfirm] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const timer = s.timer;
  const view = timer ? timerView(timer, now) : null;
  const rem = view?.remaining ?? 0;
  const locked = Boolean(s.pending || s.savingId);
  const canToggle = Boolean(timer) && !locked && rem > 0;
  useSpaceToggle(anchor, canToggle ? () => (timer?.running ? pauseTimer() : resumeTimer()) : null);

  useEffect(() => {
    window.addEventListener(TIMER_FINISH_EVENT, fire);
    return () => window.removeEventListener(TIMER_FINISH_EVENT, fire);
  }, [fire]);

  if (!timer || !view) return <div ref={anchor} />;
  const saving = Boolean(s.savingId);
  const save = timerSaveAction(s, "Save minutes");
  const linkedId = timer.taskId;
  const linked = linkedId === null ? null : day.members[day.me.id].tasks.find((t) => t.id === linkedId);
  const onBreak = view.kind === "break";
  const round = timer.pomo?.round ?? 0;

  return (
    <div ref={anchor} className="space-y-3 border border-rule p-4">
      <p className="meta">
        {modeLabel(timer)}
        {view.kind === "pomodoro" ? <RoundDots round={round} /> : null}
      </p>
      <TimerRing
        owner={day.me.id}
        progress={view.progress}
        running={timer.running && rem > 0 && !locked}
        reduced={reduced}
        className="mx-auto aspect-square w-[min(62vw,224px)]"
      >
        <HeartFloat hearts={hearts} />
        <p role="timer" className={CLOCK} aria-label={view.aria}>
          {formatClock(view.shown)}
        </p>
        <p className="meta mt-2" aria-live="polite">
          {timerStatusLabel(s, rem)}
        </p>
        {view.kind === "stopwatch" ? <p className="meta">Lap {view.lap}</p> : null}
        {view.kind === "pomodoro" ? (
          <p className="meta">
            Round {roundInSet(round)} of {POMO.rounds}
          </p>
        ) : null}
      </TimerRing>
      {linkedId !== null ? (
        <p className="meta flex flex-wrap items-center gap-x-2">
          <span>Task: {linked ? linked.title : "linked task"}</span>
          {!saving ? (
            <button type="button" className="btn-link" onClick={() => unlinkTimerTask(linkedId)}>
              Unlink
            </button>
          ) : null}
        </p>
      ) : null}
      <div className="sheet-actions">
        {!locked && timer.running && rem > 0 ? (
          <button type="button" className="btn-ghost" onClick={pauseTimer}>
            Pause
          </button>
        ) : null}
        {!locked && !timer.running && rem > 0 ? (
          <button type="button" className="btn-ghost" onClick={resumeTimer}>
            Resume
          </button>
        ) : null}
        {onBreak ? (
          <button type="button" className="btn-primary" onClick={endBreak}>
            End break
          </button>
        ) : (
          <>
            <button type="button" className="btn-primary" disabled={saving} onClick={() => void save.run()}>
              {save.label}
            </button>
            <button type="button" className="btn-ghost" disabled={saving} onClick={() => setConfirm(true)}>
              Discard
            </button>
          </>
        )}
      </div>
      {canToggle ? <p className="meta hidden sm:block">Space pauses and resumes.</p> : null}
      {s.pending ? (
        <p className="meta">
          {s.pending.minutes} min will be saved for {s.pending.date}.
        </p>
      ) : null}
      <TimerNotices s={s} />
      <TimerDiscardDialog open={confirm} onDone={() => setConfirm(false)} />
    </div>
  );
}
