"use client";

import { useSyncExternalStore } from "react";
import type { UserId } from "@/shared/types";
import {
  loadPending,
  loadTimer,
  TIMER_CHANGE_EVENT,
  timerIsVolatile,
  type PendingFocusSave,
  type TimerState,
} from "./timerState";

/** `conflict`: the request id is already stored with a different entry, so this one needs a new id. */
export type TimerStatus = {
  savingId: string | null;
  error: string | null;
  missingLink: boolean;
  conflict: boolean;
};

export type FocusTimerSnapshot = TimerStatus & {
  timer: TimerState | null;
  /** The stored save for the current timer. While present, the timer is locked. */
  pending: PendingFocusSave | null;
  /** True when the browser refused to store the timer, so a reload would lose it. */
  volatile: boolean;
};

export const CLEAR: TimerStatus = { savingId: null, error: null, missingLink: false, conflict: false };
const EMPTY: FocusTimerSnapshot = { ...CLEAR, timer: null, pending: null, volatile: false };

let status: TimerStatus = CLEAR;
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

export const timerStatus = () => status;

export function setStatus(next: Partial<TimerStatus>) {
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
