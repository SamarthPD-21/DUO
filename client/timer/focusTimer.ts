"use client";

import { useSyncExternalStore } from "react";
import type { UserId } from "@/shared/types";
import { sendFocusOnce } from "./sendFocus";
import { notifyDataChanged } from "@/client/core/live";
import {
  TIMER_CHANGE_EVENT,
  elapsedMinutes,
  loadPending,
  loadTimer,
  pause,
  remainingNow,
  resume,
} from "./timerState";
import {
  savePending,
  saveTimer,
  timerIsVolatile,
  type PendingFocusSave,
  type PomoInfo,
  type TimerState,
} from "./timerState";

/**
 * One focus timer per tab, shared by the shell banner and the Focus sheet.
 * A save freezes the timer and stores an immutable payload; retries resend it
 * unchanged. Success only clears storage that still belongs to that request.
 */

/** `conflict`: the request id is already stored with a different entry, so this one needs a new id. */
type Status = { savingId: string | null; error: string | null; missingLink: boolean; conflict: boolean };

export type FocusTimerSnapshot = Status & {
  timer: TimerState | null;
  /** The stored save for the current timer. While present, the timer is locked. */
  pending: PendingFocusSave | null;
  /** True when the browser refused to store the timer, so a reload would lose it. */
  volatile: boolean;
};

const CLEAR: Status = { savingId: null, error: null, missingLink: false, conflict: false };
const TIMER_CONFLICT =
  "A different focus entry was already saved under this timer. " +
  "Your minutes are kept here: save them as a new entry or discard them.";
const EMPTY: FocusTimerSnapshot = { ...CLEAR, timer: null, pending: null, volatile: false };

let status: Status = CLEAR;
let snapshot: FocusTimerSnapshot | null = null;
const listeners = new Set<() => void>();

function compute(): FocusTimerSnapshot {
  const timer = loadTimer();
  const stored = timer ? loadPending("timer", timer.owner) : null;
  const pending = timer && stored && stored.requestId === timer.requestId ? stored : null;
  // Backwards compatible: if no mode field, default to countdown
  if (timer && timer.mode === undefined) timer.mode = "countdown";
  if (timer && timer.mode === "countup") {
    // Ensure elapsedOffset and runningTimestamp are initialized
    timer.elapsedOffset ??= 0;
    timer.runningTimestamp ??= timer.startedAt ?? Date.now();
  }
  return { ...status, timer, pending, volatile: Boolean(timer) && timerIsVolatile() };
}

function emit() {
  snapshot = compute();
  for (const l of listeners) l();
}

function setStatus(next: Partial<Status>) {
  status = { ...status, ...next };
  emit();
}

const onStorage = (e: StorageEvent) => {
  if (e.key === null || e.key.startsWith("duo.")) emit();
};

const onVisible = () => {
  if (document.visibilityState === "visible") emit();
};

function subscribe(cb: () => void) {
  if (listeners.size === 0) {
    window.addEventListener(TIMER_CHANGE_EVENT, emit);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
  }
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      window.removeEventListener(TIMER_CHANGE_EVENT, emit);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}

function getSnapshot(): FocusTimerSnapshot {
  if (!snapshot) snapshot = compute();
  return snapshot;
}

const getServerSnapshot = (): FocusTimerSnapshot => EMPTY;

export function useFocusTimer(owner: UserId): FocusTimerSnapshot {
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!s.timer || s.timer.owner !== owner) return EMPTY;
  return s;
}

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
  const stillCurrent = status.savingId === id;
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
  if (status.savingId) return false;
  const timer = loadTimer();
  // A Pomodoro break is rest, never focus: it has nothing to save.
  if (!timer || timer.pomo?.phase === "break") return false;
  if (status.conflict) return false;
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
  if (status.savingId) return false;
  const timer = loadTimer();
  if (!timer || timer.taskId !== taskId) return false;
  const pending = loadPending("timer", timer.owner);
  if (pending && pending.requestId === timer.requestId && pending.taskId === taskId) {
    savePending("timer", { ...pending, taskId: null });
  }
  saveTimer({ ...timer, taskId: null });
  if (status.missingLink) setStatus({ missingLink: false, error: null });
  return true;
}

export async function saveTimerWithoutTask(): Promise<boolean> {
  const timer = loadTimer();
  if (!timer || timer.taskId === null) return saveTimerFocus();
  unlinkTimerTask(timer.taskId);
  return saveTimerFocus();
}

export function discardTimer(): boolean {
  if (status.savingId) return false;
  const timer = loadTimer();
  if (timer && loadPending("timer", timer.owner)?.requestId === timer.requestId) savePending("timer", null);
  setStatus(CLEAR);
  saveTimer(null);
  return true;
}

/** After a conflict: the same minutes, date, links and note under a fresh request id. */
export async function saveTimerAsNew(): Promise<boolean> {
  if (status.savingId) return false;
  const timer = loadTimer();
  const pending = timer ? loadPending("timer", timer.owner) : null;
  if (!timer || !pending || pending.requestId !== timer.requestId) return false;
  const requestId = crypto.randomUUID();
  const next = { ...pending, requestId };
  savePending("timer", next);
  saveTimer({ ...timer, requestId });
  return send(next);
}
