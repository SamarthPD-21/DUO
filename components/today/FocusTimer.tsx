"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { formatClock, formatMinutes, relativeDate } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks";
import { cn } from "@/lib/client/theme";
import type { FocusSession, Task, Track } from "@/lib/types";
import { CelebrationLayer, useCelebration } from "@/components/Celebration";
import {
  ClockIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  XIcon,
} from "@/components/icons";
import { ProgressBar, SectionCard, SectionHeader } from "@/components/ui";

const STORAGE_KEY = "duo:focus-timer";
const PRESETS = [25, 50, 90];

interface TimerState {
  status: "idle" | "running" | "paused";
  durationSec: number;
  remainingSec: number;
  endAt: number | null;
  trackId: number | null;
  taskId: number | null;
  startedDate: string | null;
}

const INITIAL_TIMER: TimerState = {
  status: "idle",
  durationSec: 25 * 60,
  remainingSec: 25 * 60,
  endAt: null,
  trackId: null,
  taskId: null,
  startedDate: null,
};

function isTimerState(value: unknown): value is TimerState {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.status === "idle" ||
      candidate.status === "running" ||
      candidate.status === "paused") &&
    typeof candidate.durationSec === "number" &&
    candidate.durationSec > 0 &&
    typeof candidate.remainingSec === "number" &&
    (candidate.endAt === null || typeof candidate.endAt === "number") &&
    (candidate.trackId === null || typeof candidate.trackId === "number") &&
    (candidate.taskId === null || typeof candidate.taskId === "number") &&
    (candidate.startedDate === null || typeof candidate.startedDate === "string")
  );
}

export default function FocusTimer({
  date,
  tracks,
  tasks,
  onLogged,
}: {
  date: string;
  tracks: Track[];
  tasks: Task[];
  onLogged: () => void;
}) {
  const [timer, setTimer] = useState<TimerState>(INITIAL_TIMER);
  const [custom, setCustom] = useState("60");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hydrated = useRef(false);
  const { celebrate, burst, toast } = useCelebration();

  const focus = useApi<FocusSession[]>(`focus:${date}`, () => api.getFocus(date));
  const focusData = focus.data;
  const focusReload = focus.reload;

  const totalMinutes = (focusData ?? []).reduce(
    (sum, session) => sum + session.minutes,
    0,
  );
  const sessionCount = focusData?.length ?? 0;

  const { status, endAt, durationSec, remainingSec, trackId, taskId, startedDate } = timer;
  const elapsedSec = Math.max(0, durationSec - remainingSec);
  const progress = durationSec > 0 ? (elapsedSec / durationSec) * 100 : 0;

  useEffect(() => {
    const handle = window.setTimeout(() => {
      hydrated.current = true;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const saved: unknown = JSON.parse(raw);
        if (!isTimerState(saved)) return;

        if (saved.status === "running" && saved.endAt !== null) {
          const remaining = Math.max(
            0,
            Math.ceil((saved.endAt - new Date().getTime()) / 1000),
          );
          if (remaining <= 0) {
            setTimer({ ...saved, status: "paused", remainingSec: 0, endAt: null });
          } else {
            setTimer({
              ...saved,
              remainingSec: Math.min(remaining, saved.durationSec),
            });
          }
        } else {
          setTimer(saved);
        }
      } catch {
        // Private mode or storage disabled — start fresh.
      }
    }, 0);

    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Persisting is a nice-to-have, never a blocker.
    }
  }, [timer]);

  const commit = useCallback(
    async (seconds: number, snapshot: TimerState) => {
      const minutes = Math.round(seconds / 60);
      if (minutes < 1) return;

      setSaving(true);
      setError(null);
      try {
        await api.createFocus({
          date: snapshot.startedDate ?? date,
          minutes,
          trackId: snapshot.trackId,
          taskId: snapshot.taskId,
        });
        focusReload();
        onLogged();
        celebrate(
          `+${minutes} focus ${minutes === 1 ? "minute" : "minutes"} for Team DUO.`,
        );
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setSaving(false);
      }
    },
    [date, focusReload, onLogged, celebrate],
  );

  const finish = useCallback(
    (snapshot: TimerState, elapsedSeconds: number) => {
      setTimer((previous) => ({
        ...previous,
        status: "idle",
        remainingSec: snapshot.durationSec,
        endAt: null,
        trackId: snapshot.trackId,
        taskId: snapshot.taskId,
      }));

      if (elapsedSeconds < 60) {
        setNotice("Under a minute — nothing logged. No fake points. Go again.");
        return;
      }

      setNotice(null);
      void commit(elapsedSeconds, snapshot);
    },
    [commit],
  );

  useEffect(() => {
    if (status !== "running" || endAt === null) return;

    const snapshot: TimerState = {
      status,
      endAt,
      durationSec,
      remainingSec: durationSec,
      trackId,
      taskId,
      startedDate,
    };
    let done = false;

    const tick = () => {
      if (done) return;
      const remaining = Math.max(
        0,
        Math.ceil((endAt - new Date().getTime()) / 1000),
      );

      if (remaining <= 0) {
        done = true;
        finish(snapshot, durationSec);
        return;
      }

      setTimer((previous) =>
        previous.status === "running" && previous.remainingSec !== remaining
          ? { ...previous, remainingSec: remaining }
          : previous,
      );
    };

    tick();
    const handle = window.setInterval(tick, 500);
    return () => window.clearInterval(handle);
  }, [status, endAt, durationSec, trackId, taskId, startedDate, finish]);

  function handleStart() {
    setError(null);
    setNotice(null);
    setTimer((previous) => {
      const remaining =
        previous.remainingSec > 0 ? previous.remainingSec : previous.durationSec;
      return {
        ...previous,
        status: "running",
        remainingSec: remaining,
        endAt: new Date().getTime() + remaining * 1000,
        startedDate: previous.startedDate ?? date,
      };
    });
  }

  function handlePause() {
    setTimer((previous) => {
      if (previous.status !== "running" || previous.endAt === null) return previous;
      const remaining = Math.max(
        0,
        Math.ceil((previous.endAt - new Date().getTime()) / 1000),
      );
      return { ...previous, status: "paused", remainingSec: remaining, endAt: null };
    });
  }

  function handleFinish() {
    if (status === "idle") return;
    let seconds = elapsedSec;
    if (status === "running" && endAt !== null) {
      const remaining = Math.max(
        0,
        Math.ceil((endAt - new Date().getTime()) / 1000),
      );
      seconds = Math.max(0, durationSec - remaining);
    }
    finish(timer, seconds);
  }

  function handleCancel() {
    setError(null);
    setNotice(null);
    setTimer((previous) => ({
      ...previous,
      status: "idle",
      remainingSec: previous.durationSec,
      endAt: null,
    }));
  }

  function applyDuration(minutes: number) {
    const safe = Math.min(240, Math.max(1, Math.round(minutes)));
    setCustom(String(safe));
    setNotice(null);
    setTimer((previous) => ({
      ...previous,
      status: "idle",
      durationSec: safe * 60,
      remainingSec: safe * 60,
      endAt: null,
    }));
  }

  function applyCustom() {
    const minutes = Number(custom);
    if (!Number.isFinite(minutes) || minutes < 1) {
      setError("Pick a duration between 1 and 240 minutes.");
      return;
    }
    applyDuration(minutes);
  }

  const statusLabel =
    status === "running" ? "Focusing" : status === "paused" ? "Paused" : "Ready";
  const canEdit = status === "idle";

  return (
    <SectionCard>
      <CelebrationLayer burst={burst} toast={toast} />
      <SectionHeader
        icon={<ClockIcon size={17} />}
        title="Focus timer"
        hint={`${relativeDate(date)} · one session at a time`}
      />

      <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-transparent p-4">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow">{statusLabel}</span>
          <span
            className={cn(
              "text-[0.68rem] font-semibold uppercase tracking-[0.12em]",
              status === "running" ? "text-emerald-300" : "text-white/35",
            )}
          >
            {status === "running" ? "In the zone" : `${Math.round(progress)}%`}
          </span>
        </div>

        <p
          className="mt-1 font-display text-5xl font-bold tabular-nums tracking-tight text-white sm:text-6xl"
          aria-live="off"
        >
          {formatClock(remainingSec)}
        </p>

        <ProgressBar
          className="mt-3"
          value={elapsedSec}
          max={durationSec}
          tone="team"
          size="sm"
        />

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESETS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className={cn(
                "chip",
                durationSec === minutes * 60 && "chip-active",
              )}
              onClick={() => applyDuration(minutes)}
              disabled={!canEdit}
            >
              {minutes}m
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={240}
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              aria-label="Custom focus minutes"
              className="field w-16 px-2 py-1.5 text-center text-xs"
              disabled={!canEdit}
            />
            <button
              type="button"
              className="btn-ghost px-2.5 py-1.5 text-xs"
              onClick={applyCustom}
              disabled={!canEdit}
            >
              Set
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="focus-track" className="field-label">
            Track
          </label>
          <select
            id="focus-track"
            className="field"
            value={trackId ?? ""}
            onChange={(event) =>
              setTimer((previous) => ({
                ...previous,
                trackId: event.target.value ? Number(event.target.value) : null,
              }))
            }
          >
            <option value="">No track</option>
            {tracks.map((track) => (
              <option key={track.id} value={track.id}>
                {track.emoji} {track.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="focus-task" className="field-label">
            Task (optional)
          </label>
          <select
            id="focus-task"
            className="field"
            value={taskId ?? ""}
            onChange={(event) =>
              setTimer((previous) => ({
                ...previous,
                taskId: event.target.value ? Number(event.target.value) : null,
              }))
            }
          >
            <option value="">No task</option>
            {tasks
              .filter((task) => !task.done)
              .map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {status === "idle" ? (
          <button type="button" className="btn-primary flex-1" onClick={handleStart}>
            <PlayIcon size={16} />
            Start focus
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={status === "running" ? handlePause : handleStart}
            >
              {status === "running" ? (
                <>
                  <PauseIcon size={16} />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon size={16} />
                  Resume
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleFinish}
              disabled={saving}
            >
              <StopIcon size={15} />
              Finish
            </button>
            <button
              type="button"
              className="btn-icon"
              aria-label="Cancel focus session"
              onClick={handleCancel}
              disabled={saving}
            >
              <XIcon size={15} />
            </button>
          </>
        )}
      </div>

      {saving ? (
        <p className="mt-3 text-xs font-medium text-emerald-300">Logging your focus…</p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-soft">
          {notice}
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3">
        <div>
          <p className="eyebrow">Your focus · {relativeDate(date)}</p>
          <p className="font-display text-xl font-bold tabular-nums text-white">
            {formatMinutes(totalMinutes)}
          </p>
          <p className="text-[0.68rem] text-white/30">
            {sessionCount} {sessionCount === 1 ? "session" : "sessions"} logged
          </p>
        </div>
        <p className="max-w-[9rem] text-right text-[0.65rem] leading-relaxed text-white/30">
          Every 5 focused minutes = 1 team XP.
        </p>
      </div>
    </SectionCard>
  );
}
