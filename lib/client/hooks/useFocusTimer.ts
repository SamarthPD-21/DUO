"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiError } from "@/lib/client/api";
import { useToast } from "@/components/providers/ToastProvider";
import type { Task } from "@/lib/types";
import {
  addPending,
  claimSession,
  getServerSnapshot,
  getSnapshot,
  idleTimer,
  pauseTimer,
  removePending,
  setDuration,
  startTimer,
  subscribe,
  updatePending,
  writeTimer,
  type TimerState,
} from "@/lib/client/focus/store";
import { errorMessage } from "./useApi";

interface UseFocusTimerOptions {
  date: string;
  tasks: Task[];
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

export function useFocusTimer({
  date,
  tasks,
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

  const now = useNow(timer.status === "running");
  const remainingSec =
    timer.status === "running" && timer.endAt !== null
      ? Math.max(0, Math.ceil((timer.endAt - now) / 1000))
      : timer.remainingSec;

  const flush = useCallback(async () => {
    if (flushing.current) return;
    if (getSnapshot().pending.length === 0) return;
    flushing.current = true;

    let logged = 0;
    let failure: string | null = null;

    try {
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
          if (
            caught instanceof ApiError &&
            caught.status === 404 &&
            item.taskId !== null
          ) {
            updatePending(item.id, { taskId: null });
            continue;
          }
          failure = errorMessage(caught);
          break;
        }
      }
    } finally {
      flushing.current = false;
    }

    setError(failure);
    if (logged > 0) {
      onLogged();
      celebrate(
        `+${logged} focus ${logged === 1 ? "minute" : "minutes"} for Team DUO.`,
      );
    }
  }, [celebrate, onLogged]);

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
    const current = getSnapshot().timer;
    if (
      current.taskId !== null &&
      !tasks.some((task) => task.id === current.taskId)
    ) {
      writeTimer({ ...current, taskId: null });
    }
  }, [tasks]);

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
    void flush();
  }, [flush]);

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
  };
}
