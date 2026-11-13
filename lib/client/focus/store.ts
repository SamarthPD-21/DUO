"use client";

export type TimerStatus = "idle" | "running" | "paused";

export interface TimerState {
  status: TimerStatus;
  sessionId: string | null;
  durationSec: number;
  remainingSec: number;
  endAt: number | null;
  trackId: number | null;
  taskId: number | null;
  startedDate: string | null;
}

export interface PendingFocus {
  id: string;
  date: string;
  minutes: number;
  trackId: number | null;
  taskId: number | null;
}

export interface FocusSnapshot {
  timer: TimerState;
  pending: PendingFocus[];
}

const STORAGE_KEY = "duo:focus-timer:v2";
const LEGACY_KEY = "duo:focus-timer";
const PENDING_KEY = "duo:focus-pending:v1";
const COMMITTED_KEY = "duo:focus-committed:v1";
const CHANNEL_NAME = "duo-focus";

export const INITIAL_TIMER: TimerState = {
  status: "idle",
  sessionId: null,
  durationSec: 25 * 60,
  remainingSec: 25 * 60,
  endAt: null,
  trackId: null,
  taskId: null,
  startedDate: null,
};

const SERVER_SNAPSHOT: FocusSnapshot = { timer: INITIAL_TIMER, pending: [] };

const listeners = new Set<() => void>();
let cache: FocusSnapshot = SERVER_SNAPSHOT;
let cachedTimerRaw: string | null | undefined;
let cachedPendingRaw: string | null | undefined;
let attached = false;
let channel: BroadcastChannel | null = null;

function isTimer(value: unknown): value is TimerState {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.status === "idle" ||
      candidate.status === "running" ||
      candidate.status === "paused") &&
    (candidate.sessionId === null || typeof candidate.sessionId === "string") &&
    typeof candidate.durationSec === "number" &&
    candidate.durationSec > 0 &&
    typeof candidate.remainingSec === "number" &&
    (candidate.endAt === null || typeof candidate.endAt === "number") &&
    (candidate.trackId === null || typeof candidate.trackId === "number") &&
    (candidate.taskId === null || typeof candidate.taskId === "number") &&
    (candidate.startedDate === null || typeof candidate.startedDate === "string")
  );
}

function isPending(value: unknown): value is PendingFocus {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.date === "string" &&
    typeof candidate.minutes === "number" &&
    candidate.minutes >= 1 &&
    (candidate.trackId === null || typeof candidate.trackId === "number") &&
    (candidate.taskId === null || typeof candidate.taskId === "number")
  );
}

function parseTimer(raw: string | null): TimerState {
  if (!raw) return INITIAL_TIMER;
  try {
    const value: unknown = JSON.parse(raw);
    return isTimer(value) ? value : INITIAL_TIMER;
  } catch {
    return INITIAL_TIMER;
  }
}

function parsePending(raw: string | null): PendingFocus[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isPending) : [];
  } catch {
    return [];
  }
}

export function getSnapshot(): FocusSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  window.localStorage.removeItem(LEGACY_KEY);
  const timerRaw = window.localStorage.getItem(STORAGE_KEY);
  const pendingRaw = window.localStorage.getItem(PENDING_KEY);
  if (timerRaw !== cachedTimerRaw || pendingRaw !== cachedPendingRaw) {
    cachedTimerRaw = timerRaw;
    cachedPendingRaw = pendingRaw;
    cache = { timer: parseTimer(timerRaw), pending: parsePending(pendingRaw) };
  }
  return cache;
}

export function getServerSnapshot(): FocusSnapshot {
  return SERVER_SNAPSHOT;
}

function emit() {
  for (const listener of listeners) listener();
}

function receiveTimer(timer: TimerState) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(timer);
  window.localStorage.setItem(STORAGE_KEY, raw);
  cachedTimerRaw = raw;
  cachedPendingRaw = window.localStorage.getItem(PENDING_KEY);
  cache = { timer, pending: parsePending(cachedPendingRaw) };
  emit();
}

function broadcast(timer: TimerState) {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
  channel ??= new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage({ type: "timer", timer });
}

export function writeTimer(timer: TimerState) {
  if (typeof window === "undefined") return;
  const current = getSnapshot();
  const raw = JSON.stringify(timer);
  window.localStorage.setItem(STORAGE_KEY, raw);
  cachedTimerRaw = raw;
  cachedPendingRaw = window.localStorage.getItem(PENDING_KEY);
  cache = { timer, pending: current.pending };
  emit();
  broadcast(timer);
}

function writePending(pending: PendingFocus[]) {
  if (typeof window === "undefined") return;
  const current = getSnapshot();
  const raw = JSON.stringify(pending);
  window.localStorage.setItem(PENDING_KEY, raw);
  cachedTimerRaw = window.localStorage.getItem(STORAGE_KEY);
  cachedPendingRaw = raw;
  cache = { timer: current.timer, pending };
  emit();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  if (!attached && typeof window !== "undefined") {
    attached = true;
    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY || event.key === PENDING_KEY) emit();
    });
    if ("BroadcastChannel" in window) {
      channel ??= new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener("message", (event: MessageEvent) => {
        const data = event.data as { type?: string; timer?: unknown } | null;
        if (data?.type === "timer" && isTimer(data.timer)) {
          receiveTimer(data.timer);
        }
      });
    }
  }

  return () => {
    listeners.delete(listener);
  };
}

export function randomId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && "randomUUID" in cryptoApi) return cryptoApi.randomUUID();
  return `focus-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function startTimer(date: string, now: number): TimerState {
  const previous = getSnapshot().timer;
  if (previous.status === "running") return previous;

  if (previous.status === "paused" && previous.sessionId) {
    return {
      ...previous,
      status: "running",
      remainingSec: Math.max(1, previous.remainingSec),
      endAt: now + Math.max(1, previous.remainingSec) * 1000,
    };
  }

  return {
    ...previous,
    status: "running",
    sessionId: randomId(),
    startedDate: date,
    remainingSec: previous.durationSec,
    endAt: now + previous.durationSec * 1000,
  };
}

export function pauseTimer(now: number): TimerState {
  const previous = getSnapshot().timer;
  if (previous.status !== "running" || previous.endAt === null) return previous;
  return {
    ...previous,
    status: "paused",
    remainingSec: Math.max(
      0,
      Math.ceil((previous.endAt - now) / 1000),
    ),
    endAt: null,
  };
}

export function idleTimer(previous: TimerState): TimerState {
  return {
    ...previous,
    status: "idle",
    sessionId: null,
    remainingSec: previous.durationSec,
    endAt: null,
    startedDate: null,
  };
}

export function setDuration(minutes: number): TimerState {
  const previous = getSnapshot().timer;
  const durationSec = Math.min(240, Math.max(1, Math.round(minutes))) * 60;
  return {
    ...previous,
    status: "idle",
    sessionId: null,
    durationSec,
    remainingSec: durationSec,
    endAt: null,
    startedDate: null,
  };
}

export function claimSession(sessionId: string): boolean {
  if (typeof window === "undefined") return false;
  let ids: string[] = [];
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(COMMITTED_KEY) ?? "[]",
    );
    if (Array.isArray(raw)) ids = raw.filter((id): id is string => typeof id === "string");
  } catch {
    ids = [];
  }
  if (ids.includes(sessionId)) return false;
  ids.push(sessionId);
  window.localStorage.setItem(COMMITTED_KEY, JSON.stringify(ids.slice(-100)));
  return true;
}

export function addPending(item: PendingFocus) {
  const pending = getSnapshot().pending;
  if (pending.some((entry) => entry.id === item.id)) return;
  writePending([...pending, item]);
}

export function removePending(id: string) {
  writePending(getSnapshot().pending.filter((entry) => entry.id !== id));
}

export function updatePending(
  id: string,
  patch: Partial<Omit<PendingFocus, "id">>,
) {
  writePending(
    getSnapshot().pending.map((entry) =>
      entry.id === id ? { ...entry, ...patch } : entry,
    ),
  );
}
