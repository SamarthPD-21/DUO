"use client";

import { useState } from "react";
import type { Day } from "@/shared/types";
import { startTimer } from "./focusTimer";
import { POMO, startPomodoro } from "./pomodoro";
import { primeSound } from "./alerts";
import { cn } from "@/client/core/cn";

type Mode = "countdown" | "stopwatch" | "pomodoro";

const MODES: { id: Mode; label: string }[] = [
  { id: "countdown", label: "Countdown" },
  { id: "stopwatch", label: "Stopwatch" },
  { id: "pomodoro", label: "Pomodoro" },
];
const PRESETS = [25, 50, 90];
/** A stopwatch runs until saved, up to the most one entry may hold. */
const STOPWATCH_MAX_MIN = 1440;

const SEGMENTS = "grid grid-cols-3 gap-1 rounded-[10px] border border-rule bg-tint p-1";
const SEGMENT = "min-h-[40px] rounded-[8px] text-[0.875rem] font-semibold text-graphite";
const SEGMENT_ON = "bg-paper text-ink shadow-[0_1px_2px_rgba(35,44,40,0.12)]";
const START: Record<Mode, string> = {
  countdown: "Start focus",
  stopwatch: "Start stopwatch",
  pomodoro: "Start Pomodoro",
};

export function FocusStartForm({ day }: { day: Day }) {
  const tracks = day.tracks.filter((t) => t.userId === day.me.id);
  const openTasks = day.members[day.me.id].tasks.filter((t) => !t.done);
  const [mode, setMode] = useState<Mode>("countdown");
  const [minutes, setMinutes] = useState("25");
  const [trackId, setTrackId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const canFocus = day.date <= day.me.today;

  function start() {
    const base = {
      owner: day.me.id,
      date: day.date,
      trackId: trackId ? Number(trackId) : null,
      taskId: taskId ? Number(taskId) : null,
    };
    let n = Number(minutes);
    if (mode === "countdown" && (!Number.isInteger(n) || n < 1 || n > 1440)) {
      setErr("Enter minutes from 1 to 1440.");
      return;
    }
    setErr(null);
    primeSound();
    if (mode === "pomodoro") {
      startPomodoro(base);
      return;
    }
    if (mode === "stopwatch") n = STOPWATCH_MAX_MIN;
    startTimer({ ...base, minutes: n, mode: mode === "stopwatch" ? "countup" : "countdown" });
  }

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Timer mode" className={SEGMENTS}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            className={cn(SEGMENT, mode === m.id && SEGMENT_ON)}
            onClick={() => {
              setMode(m.id);
              setErr(null);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === "countdown" ? (
        <div className="flex flex-wrap items-end gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={minutes === String(p)}
              className={cn("btn-ghost", minutes === String(p) && "border-ink")}
              onClick={() => setMinutes(String(p))}
            >
              {p} min
            </button>
          ))}
          <div className="w-28">
            <label className="field-label" htmlFor="f-min">
              Minutes
            </label>
            <input
              id="f-min"
              type="number"
              min={1}
              max={1440}
              step={1}
              className="field"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
        </div>
      ) : (
        <p className="meta">
          {mode === "stopwatch"
            ? "Counts up until you save. The ring fills once every 25 minutes."
            : `${POMO.focus} min focus, then a ${POMO.shortBreak} min break, and a ${POMO.longBreak} min break ` +
              `after ${POMO.rounds} rounds. Each round saves itself; breaks are offered, never forced.`}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="f-track">
            Track
          </label>
          <select id="f-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
            <option value="">No track</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="f-task">
            Task (optional)
          </label>
          <select id="f-task" className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">No task</option>
            {openTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn-primary" onClick={start} disabled={!canFocus}>
          {START[mode]}
        </button>
      </div>
      {err ? (
        <p role="alert" className="error-text">
          {err}
        </p>
      ) : null}
    </div>
  );
}
