"use client";

import { notifyDataChanged } from "@/client/core/live";
import type { UserId } from "@/shared/types";
import { sendFocusOnce } from "./sendFocus";
import {
  elapsedMinutes,
  loadPending,
  loadTimer,
  pause,
  remainingNow,
  resume,
  savePending,
  saveTimer,
  type PendingFocusSave,
  type PomoInfo,
  type TimerState,
} from "./timerState";
import { CLEAR, setStatus, timerStatus } from "./timerStore";

/**
 * The actions on the one focus timer in this tab. A save freezes the timer and stores an unchangeable
 * entry; retries resend it as it is. Success only clears storage that still belongs to that entry.
 */

const TIMER_CONFLICT =
  "A different focus entry was already saved under this timer. " +
  "Your minutes are kept here: save them as a new entry or discard them.";

export function startTimer(input: {
  owner: UserId;
  date: string;
  trackId: number | null;
  taskId: number | null;
  minutes: number;
  mode?: "countup" | "countdown";
  pomo?: PomoInfo;
}): boolean {
  const current = loadTimer();
  if (current && current.owner === input.owner) return false;
  const dur = input.minutes * 60;
  setStatus(CLEAR);
  const timerState: TimerState = {
    requestId: crypto.randomUUID(),
    owner: input.owner,
    date: input.date,
    trackId: input.trackId,
    taskId: input.taskId,
    durationSec: dur,
    remainingSec: dur,
    running: true,
    startedAt: Date.now(),
    ...(input.mode === "countup" ? { mode: "countup", elapsedOffset: 0, runningTimestamp: Date.now() } : {}),
    ...(input.pomo ? { pomo: input.pomo } : {}),
  };
  saveTimer(timerState);
  return true;
}

function lockedTimer(): TimerState | null {
  const timer = loadTimer();
  if (!timer) return null;
  const pending = loadPending("timer", timer.owner);
  if (pending && pending.requestId === timer.requestId) return null;
  return timer;
}

export function pauseTimer() {
  const timer = lockedTimer();
  if (timer && timer.running) saveTimer(pause(timer));
}

export function resumeTimer() {
  const timer = lockedTimer();
  if (timer && !timer.running) saveTimer(resume(timer));
}

/** Stops a running timer whose time is up, so it waits at zero instead of ending again on reload. */
export function finishTimer() {
  const timer = lockedTimer();
  if (timer && timer.running && remainingNow(timer) <= 0) saveTimer(pause(timer));
}

async function send(payload: PendingFocusSave): Promise<boolean> {
  const id = payload.requestId;
  setStatus({ ...CLEAR, savingId: id });
  const result = await sendFocusOnce(payload);
  const stillCurrent = timerStatus().savingId === id;
  if (result.kind === "saved") {
    if (loadPending("timer", payload.owner)?.requestId === id) savePending("timer", null);
    if (loadTimer()?.requestId === id) saveTimer(null);
    if (stillCurrent) setStatus(CLEAR);
    notifyDataChanged();
    return true;
  }
  if (!stillCurrent) return false;
  if (result.kind === "conflict") {
    setStatus({ ...CLEAR, conflict: true, error: TIMER_CONFLICT });
  } else if (result.kind === "missing") {
    setStatus({ savingId: null, missingLink: true, error: "The linked task was deleted. Save without it?" });
  } else if (result.kind === "rejected") {
    setStatus({ savingId: null, error: "This focus can’t be saved. Discard it or try again later." });
  } else {
    setStatus({ savingId: null, error: "Couldn’t save focus. Try again." });
  }
  return false;
}

/** Freezes the timer on first save; later calls resend the same stored payload. */
export async function saveTimerFocus(): Promise<boolean> {
  if (timerStatus().savingId) return false;
  const timer = loadTimer();
  // A Pomodoro break is rest, never focus: it has nothing to save.
  if (!timer || timer.pomo?.phase === "break") return false;
  if (timerStatus().conflict) return false;
  let pending = loadPending("timer", timer.owner);
  if (!pending || pending.requestId !== timer.requestId) {
    const frozen = pause(timer);
    const minutes = Math.min(1440, elapsedMinutes(frozen));
    if (minutes < 1) {
      setStatus({ error: "Focus must be at least 1 minute before saving.", missingLink: false });
      return false;
    }
    pending = {
      owner: timer.owner,
      requestId: timer.requestId,
      date: timer.date,
      trackId: timer.trackId,
      taskId: timer.taskId,
      minutes,
      note: "",
    };
    savePending("timer", pending);
    saveTimer(frozen);
  }
  return send(pending);
}

/**
 * Drops a deleted task link. Safe for a stored save too: either it was never
 * recorded, or the server already cleared that link when the task was deleted.
 */
export function unlinkTimerTask(taskId: number): boolean {
  if (timerStatus().savingId) return false;
  const timer = loadTimer();
  if (!timer || timer.taskId !== taskId) return false;
  const pending = loadPending("timer", timer.owner);
  if (pending && pending.requestId === timer.requestId && pending.taskId === taskId) {
    savePending("timer", { ...pending, taskId: null });
  }
  saveTimer({ ...timer, taskId: null });
  if (timerStatus().missingLink) setStatus({ missingLink: false, error: null });
  return true;
}

export async function saveTimerWithoutTask(): Promise<boolean> {
  const timer = loadTimer();
  if (!timer || timer.taskId === null) return saveTimerFocus();
  unlinkTimerTask(timer.taskId);
  return saveTimerFocus();
}

export function discardTimer(): boolean {
  if (timerStatus().savingId) return false;
  const timer = loadTimer();
  if (timer && loadPending("timer", timer.owner)?.requestId === timer.requestId) savePending("timer", null);
  setStatus(CLEAR);
  saveTimer(null);
  return true;
}

/** After a conflict: the same minutes, date, links and note under a fresh request id. */
export async function saveTimerAsNew(): Promise<boolean> {
  if (timerStatus().savingId) return false;
  const timer = loadTimer();
  const pending = timer ? loadPending("timer", timer.owner) : null;
  if (!timer || !pending || pending.requestId !== timer.requestId) return false;
  const requestId = crypto.randomUUID();
  const next = { ...pending, requestId };
  savePending("timer", next);
  saveTimer({ ...timer, requestId });
  return send(next);
}
