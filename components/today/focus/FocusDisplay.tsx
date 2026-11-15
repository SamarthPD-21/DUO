"use client";

import { motion } from "motion/react";
import { formatClock } from "@/lib/client/date";
import { useMe } from "@/lib/client/hooks/useMe";
import { springs } from "@/lib/client/motion";
import { cn, MEMBERS } from "@/lib/client/theme";
import type { FocusTimerController } from "@/lib/client/hooks/useFocusTimer";

const RADIUS = 92;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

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

  const color = MEMBERS[useMe().id].accent;

  return (
    <div>
      <p className="sr-only" role="status" aria-live="polite">
        {status === "running"
          ? "Focus timer running."
          : status === "paused"
            ? "Focus timer paused."
            : "Focus timer ready."}
      </p>

      <div className="relative mx-auto aspect-square w-full max-w-[15rem]">
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r={RADIUS} fill="none" stroke="#232838" strokeWidth="8" />
          <motion.circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            initial={false}
            animate={{ strokeDashoffset: CIRCUMFERENCE * (1 - progress / 100) }}
            transition={springs.gentle}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p
            role="timer"
            aria-live="off"
            className="font-display text-5xl font-bold tabular-nums text-chalk sm:text-6xl"
            style={{ fontVariationSettings: '"wdth" 85' }}
          >
            {formatClock(remainingSec)}
          </p>
          <p className={cn("mt-1 text-sm", status === "running" ? "text-chalk" : "text-faint")}>
            {statusLabel}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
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
            className="field tabular w-16 px-2 py-1.5 text-center text-xs"
            disabled={!canEdit}
          />
          <button
            type="button"
            className="btn-ghost min-h-9 px-3 py-1.5 text-xs"
            onClick={onApplyCustom}
            disabled={!canEdit}
          >
            Set
          </button>
        </div>
      </div>
      {customError ? (
        <p role="alert" className="mt-2 text-center text-xs text-danger">
          {customError}
        </p>
      ) : null}
    </div>
  );
}
