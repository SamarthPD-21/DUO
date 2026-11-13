"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { api, ApiError } from "@/lib/client/api";
import { useToast } from "@/components/providers/ToastProvider";
import type { Task } from "@/lib/types";
import {
  acquireFlushLock,
  addPending,
  claimSession,
  dismissFailed,
  getServerSnapshot,
  getSnapshot,
  idleTimer,
  pauseTimer,
  quarantinePending,
  randomId,
  releaseFlushLock,
  removePending,
  setDuration,
  startTimer,
  subscribe,
  updatePending,
  writeTimer,
  type FailedFocus,
  type TimerState,
} from "@/lib/client/focus/store";
import { errorMessage } from "./useApi";

interface UseFocusTimerOptions {
  date: string;
  tasks: Task[];
  tasksLoaded: boolean;
  onLogged: () => void;
}

export interface FocusTimerController {
  status: TimerState["status"];
  durationSec: number;
  remainingSec: number;
  progress: number;
  trackId: number | null;
  taskId: number | null;
  pendingCount: number;
  failed: FailedFocus[];
  error: string | null;
  notice: string | null;
  start: () => void;
  pause: () => void;
  finish: () => void;
  cancel: () => void;
  setDurationMinutes: (minutes: number) => void;
  setTrack: (trackId: number | null) => void;
  setTask: (taskId: number | null) => void;
  retry: () => void;
  dismissError: () => void;
  dismissFailed: (id: string) => void;
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const handle = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(handle);
  }, [active]);

  return now;
}

// Statuses that mean "try again later" rather than "this log is invalid":
// signed out or locked (retry after signing back in), timeout, rate limit.
const RETRY_LATER_STATUSES = new Set([401, 403, 408, 429]);

function isNonRetryable(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    !RETRY_LATER_STATUSES.has(error.status)
  );
}

export function useFocusTimer({
  date,
  tasks,
  tasksLoaded,
  onLogged,
}: UseFocusTimerOptions): FocusTimerController {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const timer = snapshot.timer;
  const { celebrate } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const flushing = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const retryTimer = useRef<number | null>(null);
  const attempts = useRef(0);
  const lockOwner = useRef<string | null>(null);

  const now = useNow(timer.status === "running");
  const remainingSec =
    timer.status === "running" && timer.endAt !== null
      ? Math.max(0, Math.ceil((timer.endAt - now) / 1000))
      : timer.remainingSec;

  const clearRetry = useCallback(() => {
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    if (getSnapshot().pending.length === 0) return;
    flushing.current = true;

    let logged = 0;
    let failure: string | null = null;
    let transient = false;

    const drain = async () => {
      for (;;) {
        const item = getSnapshot().pending[0];
        if (!item) break;
        try {
          await api.createFocus({
            date: item.date,
            minutes: item.minutes,
            trackId: item.trackId,
            taskId: item.taskId,
          });
          removePending(item.id);
          logged += item.minutes;
        } catch (caught) {
          if (caught instanceof ApiError && caught.status === 404) {
            if (item.taskId !== null) {
              updatePending(item.id, { taskId: null });
              continue;
            }
            if (item.trackId !== null) {
              updatePending(item.id, { trackId: null });
              continue;
            }
          }
          if (isNonRetryable(caught)) {
            quarantinePending(item.id, errorMessage(caught));
            continue;
          }
          failure = errorMessage(caught);
          transient = true;
          break;
        }
      }
    };

    try {
      if (typeof navigator !== "undefined" && navigator.locks) {
        await navigator.locks.request("duo-focus-flush", drain);
      } else {
        lockOwner.current ??= randomId();
        const locked = await acquireFlushLock(lockOwner.current);
        if (!locked) return;
        try {
          await drain();
        } finally {
          releaseFlushLock(lockOwner.current);
        }
      }
    } catch (caught) {
      failure = errorMessage(caught);
      transient = true;
    } finally {
      flushing.current = false;
    }

    if (transient) {
      attempts.current = Math.min(attempts.current + 1, 6);
      setError(failure);
      clearRetry();
      const delay = Math.min(30_000, 1000 * 2 ** (attempts.current - 1));
      retryTimer.current = window.setTimeout(() => {
        retryTimer.current = null;
        void flushRef.current();
      }, delay);
    } else {
      attempts.current = 0;
      clearRetry();
      setError(null);
    }

    if (logged > 0) {
      onLogged();
      celebrate(
        `+${logged} focus ${logged === 1 ? "minute" : "minutes"} for Team DUO.`,
      );
    }
  }, [celebrate, clearRetry, onLogged]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => () => clearRetry(), [clearRetry]);

  const commit = useCallback(
    async (session: TimerState, minutes: number) => {
      if (!session.sessionId) return;
      const sessionId = session.sessionId;

      const queue = () => {
        if (!claimSession(sessionId)) return false;
        addPending({
          id: sessionId,
          date: session.startedDate ?? date,
          minutes,
          trackId: session.trackId,
          taskId: session.taskId,
        });
        writeTimer(idleTimer(session));
        return true;
      };

      let queued = false;
      if (typeof navigator !== "undefined" && navigator.locks) {
        await navigator.locks.request("duo-focus-commit", () => {
          queued = queue();
        });
      } else {
        queued = queue();
      }

      if (queued) await flush();
    },
    [date, flush],
  );

  const finish = useCallback(
    (session: TimerState, elapsedSec: number) => {
      const minutes = Math.round(elapsedSec / 60);
      if (minutes < 1) {
        writeTimer(idleTimer(session));
        setNotice("Under a minute — nothing logged. No fake points. Go again.");
        return;
      }
      setNotice(null);
      void commit(session, minutes);
    },
    [commit],
  );

  useEffect(() => {
    if (timer.status !== "running" || timer.endAt === null) return;
    const endAt = timer.endAt;
    const handle = window.setInterval(() => {
      if (Date.now() >= endAt) {
        window.clearInterval(handle);
        finish(timer, timer.durationSec);
      }
    }, 500);
    return () => window.clearInterval(handle);
  }, [timer, finish]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void flush();
    });
    return () => {
      cancelled = true;
    };
  }, [flush]);

  useEffect(() => {
    // Only a successfully loaded list can prove the chosen task is gone.
    if (!tasksLoaded) return;
    const current = getSnapshot().timer;
    if (current.taskId === null) return;
    if (current.status !== "idle" && current.startedDate !== date) return;
    if (!tasks.some((task) => task.id === current.taskId)) {
      writeTimer({ ...current, taskId: null });
    }
  }, [date, tasks, tasksLoaded]);

  const start = useCallback(() => {
    setError(null);
    setNotice(null);
    writeTimer(startTimer(date, Date.now()));
  }, [date]);

  const pause = useCallback(() => {
    const next = pauseTimer(Date.now());
    writeTimer(next);
    if (next.status === "paused" && next.remainingSec <= 0) {
      finish(next, next.durationSec);
    }
  }, [finish]);

  const finishEarly = useCallback(() => {
    if (timer.status === "idle") return;
    const remaining =
      timer.status === "running" && timer.endAt !== null
        ? Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000))
        : timer.remainingSec;
    finish(timer, Math.max(0, timer.durationSec - remaining));
  }, [timer, finish]);

  const cancel = useCallback(() => {
    setError(null);
    setNotice(null);
    writeTimer(idleTimer(getSnapshot().timer));
  }, []);

  const setDurationMinutes = useCallback((minutes: number) => {
    setNotice(null);
    writeTimer(setDuration(minutes));
  }, []);

  const setTrack = useCallback((trackId: number | null) => {
    writeTimer({ ...getSnapshot().timer, trackId });
  }, []);

  const setTask = useCallback((taskId: number | null) => {
    writeTimer({ ...getSnapshot().timer, taskId });
  }, []);

  const retry = useCallback(() => {
    attempts.current = 0;
    clearRetry();
    setError(null);
    void flush();
  }, [clearRetry, flush]);

  const dismissError = useCallback(() => setError(null), []);

  const progress =
    timer.durationSec > 0
      ? ((timer.durationSec - remainingSec) / timer.durationSec) * 100
      : 0;

  return {
    status: timer.status,
    durationSec: timer.durationSec,
    remainingSec,
    progress: Math.min(100, Math.max(0, progress)),
    trackId: timer.trackId,
    taskId: timer.taskId,
    pendingCount: snapshot.pending.length,
    failed: snapshot.failed,
    error,
    notice,
    start,
    pause,
    finish: finishEarly,
    cancel,
    setDurationMinutes,
    setTrack,
    setTask,
    retry,
    dismissError,
    dismissFailed,
  };
}
