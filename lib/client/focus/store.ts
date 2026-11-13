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

export interface FailedFocus extends PendingFocus {
  reason: string;
}

export interface FocusSnapshot {
  timer: TimerState;
  pending: PendingFocus[];
  failed: FailedFocus[];
}

const STORAGE_KEY = "duo:focus-timer:v2";
const LEGACY_KEY = "duo:focus-timer";
const PENDING_KEY = "duo:focus-pending:v1";
const FAILED_KEY = "duo:focus-failed:v1";
const COMMITTED_KEY = "duo:focus-committed:v1";
const FLUSH_LOCK_KEY = "duo:focus-flush-lock:v1";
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

const SERVER_SNAPSHOT: FocusSnapshot = {
  timer: INITIAL_TIMER,
  pending: [],
  failed: [],
};

const listeners = new Set<() => void>();
let cache: FocusSnapshot = SERVER_SNAPSHOT;
let cachedTimerRaw: string | null | undefined;
let cachedPendingRaw: string | null | undefined;
let cachedFailedRaw: string | null | undefined;
let attached = false;
let channel: BroadcastChannel | null = null;

function safeGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the in-memory cache still works for this tab.
  }
}

function safeRemove(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore blocked storage.
  }
}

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

function isFailed(value: unknown): value is FailedFocus {
  if (!isPending(value)) return false;
  return "reason" in value && typeof value.reason === "string";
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

function parseFailed(raw: string | null): FailedFocus[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isFailed) : [];
  } catch {
    return [];
  }
}

export function getSnapshot(): FocusSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const timerRaw = safeGet(STORAGE_KEY);
  const pendingRaw = safeGet(PENDING_KEY);
  const failedRaw = safeGet(FAILED_KEY);
  if (
    timerRaw !== cachedTimerRaw ||
    pendingRaw !== cachedPendingRaw ||
    failedRaw !== cachedFailedRaw
  ) {
    cachedTimerRaw = timerRaw;
    cachedPendingRaw = pendingRaw;
    cachedFailedRaw = failedRaw;
    cache = {
      timer: parseTimer(timerRaw),
      pending: parsePending(pendingRaw),
      failed: parseFailed(failedRaw),
    };
  }
  return cache;
}

export function getServerSnapshot(): FocusSnapshot {
  return SERVER_SNAPSHOT;
}

function emit() {
  for (const listener of listeners) listener();
}

function persist(
  timer: TimerState,
  pending: PendingFocus[],
  failed: FailedFocus[],
) {
  if (typeof window === "undefined") return;
  const timerRaw = JSON.stringify(timer);
  const pendingRaw = JSON.stringify(pending);
  const failedRaw = JSON.stringify(failed);
  safeSet(STORAGE_KEY, timerRaw);
  safeSet(PENDING_KEY, pendingRaw);
  safeSet(FAILED_KEY, failedRaw);
  cachedTimerRaw = timerRaw;
  cachedPendingRaw = pendingRaw;
  cachedFailedRaw = failedRaw;
  cache = { timer, pending, failed };
}

function receiveTimer() {
  cachedTimerRaw = undefined;
  cachedPendingRaw = undefined;
  cachedFailedRaw = undefined;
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
  persist(timer, current.pending, current.failed);
  emit();
  broadcast(timer);
}

function writePending(pending: PendingFocus[], failed: FailedFocus[]) {
  if (typeof window === "undefined") return;
  const current = getSnapshot();
  persist(current.timer, pending, failed);
  emit();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  if (!attached && typeof window !== "undefined") {
    attached = true;
    safeRemove(LEGACY_KEY);
    window.addEventListener("storage", (event) => {
      if (
        event.key === STORAGE_KEY ||
        event.key === PENDING_KEY ||
        event.key === FAILED_KEY
      ) {
        receiveTimer();
      }
    });
    if ("BroadcastChannel" in window) {
      channel ??= new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener("message", (event: MessageEvent) => {
        const data = event.data as { type?: string; timer?: unknown } | null;
        if (data?.type === "timer" && isTimer(data.timer)) receiveTimer();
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
    const raw: unknown = JSON.parse(safeGet(COMMITTED_KEY) ?? "[]");
    if (Array.isArray(raw)) {
      ids = raw.filter((id): id is string => typeof id === "string");
    }
  } catch {
    ids = [];
  }
  if (ids.includes(sessionId)) return false;
  ids.push(sessionId);
  safeSet(COMMITTED_KEY, JSON.stringify(ids.slice(-100)));
  return true;
}

export function addPending(item: PendingFocus) {
  const current = getSnapshot();
  if (current.pending.some((entry) => entry.id === item.id)) return;
  writePending([...current.pending, item], current.failed);
}

export function removePending(id: string) {
  const current = getSnapshot();
  writePending(
    current.pending.filter((entry) => entry.id !== id),
    current.failed,
  );
}

export function updatePending(
  id: string,
  patch: Partial<Omit<PendingFocus, "id">>,
) {
  const current = getSnapshot();
  writePending(
    current.pending.map((entry) =>
      entry.id === id ? { ...entry, ...patch } : entry,
    ),
    current.failed,
  );
}

export function quarantinePending(id: string, reason: string) {
  const current = getSnapshot();
  const item = current.pending.find((entry) => entry.id === id);
  if (!item) return;
  writePending(
    current.pending.filter((entry) => entry.id !== id),
    [...current.failed, { ...item, reason }],
  );
}

export function dismissFailed(id: string) {
  const current = getSnapshot();
  writePending(
    current.pending,
    current.failed.filter((entry) => entry.id !== id),
  );
}

interface StoredLock {
  owner: string;
  expiresAt: number;
}

function parseLock(raw: string | null): StoredLock | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const candidate = value as Record<string, unknown>;
    if (
      typeof candidate.owner !== "string" ||
      typeof candidate.expiresAt !== "number"
    ) {
      return null;
    }
    return { owner: candidate.owner, expiresAt: candidate.expiresAt };
  } catch {
    return null;
  }
}

/**
 * Fallback mutex for browsers without navigator.locks. The short settle delay
 * lets the last writer win before ownership is confirmed.
 */
export async function acquireFlushLock(owner: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const now = Date.now();
  const current = parseLock(safeGet(FLUSH_LOCK_KEY));
  if (current && current.owner !== owner && current.expiresAt > now) {
    return false;
  }
  safeSet(
    FLUSH_LOCK_KEY,
    JSON.stringify({ owner, expiresAt: now + 15_000 }),
  );
  await new Promise((resolve) => window.setTimeout(resolve, 30));
  return parseLock(safeGet(FLUSH_LOCK_KEY))?.owner === owner;
}

export function releaseFlushLock(owner: string) {
  if (typeof window === "undefined") return;
  if (parseLock(safeGet(FLUSH_LOCK_KEY))?.owner === owner) {
    safeRemove(FLUSH_LOCK_KEY);
  }
}
