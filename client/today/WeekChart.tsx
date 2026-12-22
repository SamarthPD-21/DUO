"use client";

import { useRef } from "react";
import { cn } from "@/client/core/cn";
import { formatLongDate } from "@/client/core/dates";
import type { WorkDay } from "@/shared/types";
import { METRICS, PEOPLE, axisStep, type Metric } from "./weekSummary";

const HEIGHT = 88;

/** Arrow keys, Home and End move between days; Escape returns to today. */
function dayAfterKey(key: string, index: number, last: number): number | null {
  if (key === "Escape" || key === "End") return last;
  if (key === "Home") return 0;
  if (key === "ArrowLeft") return Math.max(0, index - 1);
  if (key === "ArrowRight") return Math.min(last, index + 1);
  return null;
}

export function WeekChart({
  work,
  values,
  metric,
  selected,
  onSelect,
  describedBy,
}: {
  work: WorkDay[];
  values: number[][];
  metric: Metric;
  selected: number;
  onSelect: (index: number) => void;
  describedBy: string;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const last = work.length - 1;
  const step = axisStep(Math.max(...values.flat()));
  const peak = step * 3;
  const metricLabel = METRICS.find(({ id }) => id === metric)!.label;

  return (
    <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
      <div
        aria-hidden="true"
        className="flex flex-col justify-between text-right text-xs leading-none tabular-nums text-graphite"
        style={{ height: HEIGHT }}
      >
        {[3, 2, 1, 0].map((line) => (
          <span key={line}>{line * step}</span>
        ))}
      </div>
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between"
          style={{ height: HEIGHT }}
        >
          {[3, 2, 1, 0].map((line) => (
            <div key={line} className="border-t border-rule" />
          ))}
        </div>
        <div className="relative grid grid-cols-7" role="group" aria-label="Seven day chart">
          {work.map(({ date }, index) => {
            const label = formatLongDate(date);
            const isToday = index === last;
            return (
              <button
                key={date}
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                type="button"
                tabIndex={index === selected ? 0 : -1}
                aria-label={`${label}, ${metricLabel}, Samu ${values[index][0]}, Sansu ${values[index][1]}${isToday ? ", today" : ""}`}
                aria-describedby={index === selected ? describedBy : undefined}
                onFocus={() => onSelect(index)}
                onClick={() => onSelect(index)}
                onKeyDown={(event) => {
                  const next = dayAfterKey(event.key, index, last);
                  if (next === null) return;
                  event.preventDefault();
                  onSelect(next);
                  buttons.current[next]?.focus();
                }}
                className={cn(
                  "min-w-0 rounded-input pb-1",
                  index === selected ? "bg-tint/70" : "hover:bg-tint/40",
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex items-end justify-center gap-[3px]"
                  style={{ height: HEIGHT }}
                >
                  {PEOPLE.map(({ id, bar }, person) => {
                    const value = values[index][person];
                    return (
                      <span
                        key={id}
                        className={cn(
                          "w-2.5 max-w-[40%] transition-[height] duration-300 ease-out",
                          bar,
                          value === 0 && "opacity-25",
                        )}
                        style={{ height: value === 0 ? 2 : Math.max(4, (value / peak) * HEIGHT) }}
                      />
                    );
                  })}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1 block text-center text-xs",
                    isToday ? "font-semibold text-ink underline underline-offset-4" : "text-graphite",
                  )}
                >
                  {label.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
