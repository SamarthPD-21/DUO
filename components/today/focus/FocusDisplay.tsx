"use client";

import { motion } from "motion/react";
import { formatClock } from "@/lib/client/date";
import { springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";
import type { FocusTimerController } from "@/lib/client/hooks/useFocusTimer";

const RADIUS = 92;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const PRESETS = [25, 50, 90];

export function FocusDisplay({ controller, color }: { controller: FocusTimerController; color: string }) {
  const { status, durationSec, remainingSec, progress } = controller;
  const canEdit = status === "idle";
  const statusLabel =
    status === "running" ? "Focusing" : status === "paused" ? "Paused" : "Ready";

  return (
    <div>
      <p className="sr-only" role="status" aria-live="polite">
        {status === "running"
          ? "Focus timer running."
          : status === "paused"
            ? "Focus timer paused."
            : "Focus timer ready."}
      </p>

      <div className="relative mx-auto aspect-square w-full max-w-[14rem]">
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
            onClick={() => controller.setDurationMinutes(minutes)}
            aria-pressed={durationSec === minutes * 60}
            disabled={!canEdit}
          >
            {minutes}m
          </button>
        ))}
      </div>
    </div>
  );
}
