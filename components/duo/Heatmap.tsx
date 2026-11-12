"use client";

import { formatShortDate, todayISO } from "@/lib/client/date";
import {
  INTENSITY_ALPHA,
  MEMBERS,
  hexToRgba,
} from "@/lib/client/theme";

export interface HeatmapDay {
  date: string;
  samu: number;
  sansu: number;
}

function level(value: number): number {
  return Math.min(4, Math.max(0, Math.round(value)));
}

function cellBackground(samuValue: number, sansuValue: number): string {
  const samu = level(samuValue);
  const sansu = level(sansuValue);
  if (samu === 0 && sansu === 0) return "rgba(255, 255, 255, 0.045)";
  const samuColor = hexToRgba(MEMBERS.samu.accent, INTENSITY_ALPHA[samu]);
  const sansuColor = hexToRgba(MEMBERS.sansu.accent, INTENSITY_ALPHA[sansu]);
  return `linear-gradient(135deg, ${samuColor} 0 50%, ${sansuColor} 50% 100%)`;
}

export default function Heatmap({ days }: { days: HeatmapDay[] }) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: HeatmapDay[][] = [];
  for (let index = 0; index < sorted.length; index += 7) {
    weeks.push(sorted.slice(index, index + 7));
  }

  const activeDays = sorted.filter((day) => day.samu > 0 || day.sansu > 0).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {activeDays} active {activeDays === 1 ? "day" : "days"} in the last{" "}
          {sorted.length} — two people, one grid.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[0.68rem] text-white/45">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[3px]"
              style={{ backgroundColor: MEMBERS.samu.accent }}
              aria-hidden="true"
            />
            Samu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[3px]"
              style={{ backgroundColor: MEMBERS.sansu.accent }}
              aria-hidden="true"
            />
            Sansu
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <span className="inline-flex gap-0.5" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className="size-2.5 rounded-[2px]"
                  style={{
                    background: `linear-gradient(135deg, ${hexToRgba(
                      MEMBERS.samu.accent,
                      INTENSITY_ALPHA[step],
                    )} 0 50%, ${hexToRgba(
                      MEMBERS.sansu.accent,
                      INTENSITY_ALPHA[step],
                    )} 50% 100%)`,
                  }}
                />
              ))}
            </span>
            brighter = more done
          </span>
        </div>
      </div>

      <div
        className="flex gap-1 overflow-x-auto pb-1"
        role="group"
        aria-label={`Activity heatmap for the last ${sorted.length} days. Each cell is split diagonally: amber for Samu, rose for Sansu.`}
      >
        {weeks.map((week) => (
          <div key={week[0]?.date ?? "week"} className="flex flex-col gap-1">
            {week.map((day) => {
              const summary =
                day.samu === 0 && day.sansu === 0
                  ? "quiet day"
                  : `Samu ${day.samu}/4, Sansu ${day.sansu}/4`;
              return (
                <div
                  key={day.date}
                  role="img"
                  aria-label={`${formatShortDate(day.date)}: ${summary}`}
                  title={`${formatShortDate(day.date)} · ${summary}`}
                  className="size-4 shrink-0 rounded-[4px] ring-1 ring-inset ring-white/[0.05] sm:size-[1.15rem]"
                  style={{ background: cellBackground(day.samu, day.sansu) }}
                />
              );
            })}
            {week.length < 7
              ? Array.from({ length: 7 - week.length }, (_, index) => (
                  <div
                    key={`pad-${index}`}
                    className="size-4 shrink-0 rounded-[4px] bg-transparent sm:size-[1.15rem]"
                    aria-hidden="true"
                  />
                ))
              : null}
          </div>
        ))}
      </div>

      <p className="mt-2 text-[0.68rem] text-white/30">
        Today is {formatShortDate(todayISO())}. Cells fade on quiet days — they do
        not judge. Show up again tomorrow.
      </p>
    </div>
  );
}
