"use client";

import { formatClock } from "@/lib/client/date";
import { cn } from "@/lib/client/theme";
import { ProgressBar } from "@/components/ui";
import type { FocusTimerController } from "@/lib/client/hooks/useFocusTimer";

const PRESETS = [25, 50, 90];

export function FocusDisplay({
  controller,
  custom,
  customError,
  onCustomChange,
  onApplyCustom,
}: {
  controller: FocusTimerController;
  custom: string;
  customError: string | null;
  onCustomChange: (value: string) => void;
  onApplyCustom: () => void;
}) {
  const { status, durationSec, remainingSec, progress } = controller;
  const canEdit = status === "idle";
  const statusLabel =
    status === "running" ? "Focusing" : status === "paused" ? "Paused" : "Ready";

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-transparent p-4">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{statusLabel}</span>
        <span
          className={cn(
            "text-2xs font-semibold uppercase tracking-[0.12em]",
            status === "running" ? "text-emerald-300" : "text-faint",
          )}
        >
          {status === "running"
            ? "In the zone"
            : `${Math.round(progress)}%`}
        </span>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {status === "running"
          ? "Focus timer running."
          : status === "paused"
            ? "Focus timer paused."
            : "Focus timer ready."}
      </p>

      <p
        role="timer"
        aria-live="off"
        className="mt-1 font-display text-5xl font-bold tabular-nums tracking-tight text-white sm:text-6xl"
      >
        {formatClock(remainingSec)}
      </p>

      <ProgressBar
        className="mt-3"
        value={durationSec - remainingSec}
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
            onClick={() => {
              onCustomChange(String(minutes));
              controller.setDurationMinutes(minutes);
            }}
            aria-pressed={durationSec === minutes * 60}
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
            onChange={(event) => onCustomChange(event.target.value)}
            aria-label="Custom focus minutes"
            aria-invalid={customError ? true : undefined}
            className="field w-16 px-2 py-1.5 text-center text-xs"
            disabled={!canEdit}
          />
          <button
            type="button"
            className="btn-ghost px-2.5 py-1.5 text-xs"
            onClick={onApplyCustom}
            disabled={!canEdit}
          >
            Set
          </button>
        </div>
      </div>
      {customError ? (
        <p role="alert" className="mt-2 text-xs text-rose-200">
          {customError}
        </p>
      ) : null}
    </div>
  );
}
