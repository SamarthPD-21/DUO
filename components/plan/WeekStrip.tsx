"use client";

import { motion, type PanInfo } from "motion/react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { springs } from "@/lib/client/motion";
import { cn, whoTone } from "@/lib/client/theme";
import type { PlanDay, UserId } from "@/lib/types";
import { dayNumber, dayShort, weekRange } from "./planUtils";

const SWIPE_DISTANCE = 60;
const WHO_ORDER: Array<UserId | "both"> = ["samu", "sansu", "both"];

/** Who has something on a day, in a fixed order, so the dots read the same every day. */
function whoOnDay(day: PlanDay | undefined): Array<UserId | "both"> {
  if (!day) return [];
  const present = new Set(day.items.map((item) => item.who));
  return WHO_ORDER.filter((who) => present.has(who));
}

export function WeekStrip({
  start,
  dates,
  days,
  selected,
  today,
  onSelect,
  onShift,
}: {
  start: string;
  dates: string[];
  days: Map<string, PlanDay>;
  selected: string;
  today: string;
  onSelect: (date: string) => void;
  onShift: (weeks: number) => void;
}) {
  function handleDragEnd(_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) {
    if (info.offset.x > SWIPE_DISTANCE) onShift(-1);
    else if (info.offset.x < -SWIPE_DISTANCE) onShift(1);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-ghost size-11 justify-center p-0" aria-label="Previous week" onClick={() => onShift(-1)}>
          <ChevronLeftIcon />
        </button>
        <p className="tabular text-sm font-medium text-soft" aria-live="polite">
          {weekRange(start)}
        </p>
        <button type="button" className="btn-ghost size-11 justify-center p-0" aria-label="Next week" onClick={() => onShift(1)}>
          <ChevronRightIcon />
        </button>
      </div>

      <motion.div
        key={start}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        dragSnapToOrigin
        onDragEnd={handleDragEnd}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={springs.gentle}
        className="grid touch-pan-y grid-cols-7 gap-1"
        role="group"
        aria-label="Days of the week"
      >
        {dates.map((date) => {
          const isSelected = date === selected;
          const isToday = date === today;
          const count = days.get(date)?.items.length ?? 0;
          return (
            <button
              key={date}
              type="button"
              data-testid="plan-day"
              data-date={date}
              aria-pressed={isSelected}
              aria-label={`${dayShort(date)} ${dayNumber(date)}${isToday ? ", today" : ""}, ${count} ${count === 1 ? "item" : "items"}`}
              onClick={() => onSelect(date)}
              className={cn(
                "relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl py-2 transition-colors duration-150",
                isSelected ? "bg-surface-2 text-chalk" : "text-muted hover:bg-surface-1 hover:text-chalk",
              )}
            >
              <span className={cn("text-xs", isToday && "font-semibold text-team-text")}>
                {isToday ? "Today" : dayShort(date)}
              </span>
              <span className="tabular font-display text-lg font-semibold leading-none">{dayNumber(date)}</span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {whoOnDay(days.get(date)).map((who) => (
                  <span key={who} className="size-1.5 rounded-full" style={{ backgroundColor: whoTone(who).color }} />
                ))}
              </span>
              {isSelected ? (
                <motion.span
                  layoutId="plan-day-underline"
                  className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-chalk"
                  transition={springs.snappy}
                />
              ) : null}
            </button>
          );
        })}
      </motion.div>
    </div>
  );
}
