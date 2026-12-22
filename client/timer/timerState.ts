import type { UserId } from "@/shared/types";
import { memoryKeys, readStored, storageIsVolatile, storedKeys, writeStored } from "@/client/core/storage";

/** A Pomodoro timer's phase; `round` is the focus round, or the rounds finished before a break. */
export type PomoInfo = { phase: "focus" | "break"; round: number };

export type TimerState = {
  requestId: string;
  owner: UserId;
  date: string;
  trackId: number | null;
  taskId: number | null;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  startedAt: number | null;
  mode?: "countup" | "countdown";
  elapsedOffset?: number;
  runningTimestamp?: number;
  pomo?: PomoInfo;
};

/**
 * One logical focus save. Once stored, the same id and body are resent until
 * acknowledged. `owner` stays on this device: it is never sent, only used to
 * keep one person's unsaved entry from being shown to or sent as another.
 */
export type PendingFocusSave = {
  owner: UserId;
  requestId: string;
  date: string;
  trackId: number | null;
  taskId: number | null;
  minutes: number;
  note: string;
};

type PendingKind = "timer" | "manual";

const KEY = "duo.timer.v1";
const PENDING_KEYS: Record<PendingKind, string> = {
  timer: "duo.timer.pending.v1",
  manual: "duo.focus.manual.v1",
};

export const TIMER_CHANGE_EVENT = "duo:timer-change";

function isNullableNumber(v: unknown): v is number | null {
  return v === null || typeof v === "number";
}

function isOwner(v: unknown): v is UserId {
  return v === "samu" || v === "sansu";
}

function parsePomo(v: unknown): PomoInfo | undefined {
  if (!v || typeof v !== "object") return undefined;
  const p = v as Record<string, unknown>;
  if ((p.phase !== "focus" && p.phase !== "break") || typeof p.round !== "number") return undefined;
  return { phase: p.phase, round: Math.max(0, Math.floor(p.round)) };
}

function parse(key: string): Record<string, unknown> | null {
  try {
    const raw = readStored(key);
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function changed() {
  window.dispatchEvent(new Event(TIMER_CHANGE_EVENT));
}

/** The stored entry of this kind, only when it belongs to `owner`. */
export function loadPending(kind: PendingKind, owner: UserId): PendingFocusSave | null {
  if (typeof window === "undefined") return null;
  const v = parse(PENDING_KEYS[kind]);
  if (!v || v.owner !== owner || typeof v.requestId !== "string" || typeof v.date !== "string") return null;
  if (typeof v.minutes !== "number" || typeof v.note !== "string") return null;
  if (!isNullableNumber(v.trackId) || !isNullableNumber(v.taskId)) return null;
  return {
    owner,
    requestId: v.requestId,
    date: v.date,
    trackId: v.trackId,
    taskId: v.taskId,
    minutes: Math.max(1, Math.floor(v.minutes)),
    note: v.note,
  };
}

/** Returns false when the browser refused to keep it; it then lasts only until reload. */
export function savePending(kind: PendingKind, payload: PendingFocusSave | null): boolean {
  if (typeof window === "undefined") return false;
  const ok = writeStored(PENDING_KEYS[kind], payload ? JSON.stringify(payload) : null);
  changed();
  return ok;
}

export function loadTimer(): TimerState | null {
  if (typeof window === "undefined") return null;
  const v = parse(KEY);
  if (!v || typeof v.requestId !== "string" || !isOwner(v.owner)) return null;
  if (typeof v.date !== "string" || typeof v.durationSec !== "number" || typeof v.remainingSec !== "number")
    return null;
  if (typeof v.running !== "boolean") return null;
  if (!isNullableNumber(v.trackId) || !isNullableNumber(v.taskId) || !isNullableNumber(v.startedAt))
    return null;
  const timer: TimerState = {
    requestId: v.requestId,
    owner: v.owner,
    date: v.date,
    trackId: v.trackId,
    taskId: v.taskId,
    durationSec: Math.max(1, Math.floor(v.durationSec)),
    remainingSec: Math.max(0, Math.ceil(v.remainingSec)),
    running: v.running,
    startedAt: v.startedAt,
    // Backwards compatible: older stored timers have no mode and count down.
    mode: v.mode === "countup" || v.mode === "countdown" ? v.mode : undefined,
    elapsedOffset: typeof v.elapsedOffset === "number" ? v.elapsedOffset : undefined,
    runningTimestamp: typeof v.runningTimestamp === "number" ? v.runningTimestamp : undefined,
    pomo: parsePomo(v.pomo),
  };
  return timer;
}

/** Returns false when the browser refused to keep it; it then lasts only until reload. */
export function saveTimer(state: TimerState | null): boolean {
  if (typeof window === "undefined") return false;
  const ok = writeStored(KEY, state ? JSON.stringify(state) : null);
  changed();
  return ok;
}

/** True when the timer or its stored save would be lost on reload. */
export function timerIsVolatile(): boolean {
  return storageIsVolatile([KEY, PENDING_KEYS.timer]);
}

export function pendingIsVolatile(kind: PendingKind): boolean {
  return storageIsVolatile([PENDING_KEYS[kind]]);
}

/** Owner-scoped key for small per-person flags kept in local storage. */
export function flagKey(owner: UserId, name: string): string {
  return `duo.flag.${owner}.${name}`;
}

function removeLocal(keys: string[]) {
  for (const k of keys) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      /* storage unavailable */
    }
  }
}

/** Drops every stored timer, unsaved entry and flag that does not belong to `owner`. */
export function dropForeignState(owner: UserId) {
  if (typeof window === "undefined") return;
  let dropped = false;
  for (const key of [KEY, PENDING_KEYS.timer, PENDING_KEYS.manual]) {
    const v = parse(key);
    if (readStored(key) !== null && (!v || v.owner !== owner)) {
      writeStored(key, null);
      dropped = true;
    }
  }
  removeLocal(storedKeys(window.localStorage, "duo.").filter((k) => !k.startsWith(flagKey(owner, ""))));
  if (dropped) changed();
}

export function clearOwnedStorage() {
  if (typeof window === "undefined") return;
  const keys = new Set([...storedKeys(window.sessionStorage, "duo."), ...memoryKeys("duo.")]);
  for (const k of keys) writeStored(k, null);
  removeLocal(storedKeys(window.localStorage, "duo."));
  changed();
}

export function remainingNow(state: TimerState, now = Date.now()): number {
  if (!state.running || !state.startedAt) return Math.max(0, Math.ceil(state.remainingSec));
  const elapsed = (now - state.startedAt) / 1000;
  return Math.max(0, Math.ceil(state.remainingSec - elapsed));
}

/**
 * The seconds a timer shows: elapsed for count-up, remaining otherwise. Count-up
 * reads the same clock the save uses, so the shown and saved minutes agree.
 */
export function displayNow(state: TimerState, now = Date.now()): number {
  const rem = remainingNow(state, now);
  return state.mode === "countup" ? Math.max(0, state.durationSec - rem) : rem;
}

export function elapsedMinutes(state: TimerState, now = Date.now()): number {
  return Math.floor((state.durationSec - remainingNow(state, now)) / 60);
}

export function pause(state: TimerState, now = Date.now()): TimerState {
  const rem = remainingNow(state, now);
  if (state.mode === "countup") {
    // The elapsed time so far is kept beside the remaining time it is derived from.
    return {
      ...state,
      running: false,
      startedAt: null,
      remainingSec: rem,
      elapsedOffset: state.durationSec - rem,
    };
  }
  return { ...state, running: false, startedAt: null, remainingSec: rem };
}

export function resume(state: TimerState, now = Date.now()): TimerState {
  const rem = remainingNow(state, now);
  if (rem <= 0)
    return { ...state, running: false, startedAt: null, remainingSec: 0, runningTimestamp: undefined };
  if (state.mode === "countup") {
    return { ...state, running: true, startedAt: now, runningTimestamp: now, remainingSec: rem };
  }
  return { ...state, running: true, startedAt: now, remainingSec: rem };
}

export function formatClock(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
