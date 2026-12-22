"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import type { Agenda, Me, UserId } from "@/shared/types";
import { addDays, formatLongDate } from "@/client/core/dates";
import { calmTransition, useCalmMotion } from "@/client/core/motion";
import { cn } from "@/client/core/cn";
import { Chevron } from "./WeekArt";
import { WEEKDAYS } from "./weekAgenda";
import { weekRange, type DayMarks } from "./weekInsights";

export type WhoFilter = "both" | UserId;

const PAGE_BUTTON = "btn-ghost shrink-0 px-2";
const DAY = "relative flex min-h-[64px] min-w-[44px] flex-col items-center justify-start px-0.5 pt-2 pb-1";

function Marks({ marks }: { marks: DayMarks }) {
  return (
    <svg aria-hidden="true" focusable="false" width="16" height="8" viewBox="0 0 16 8" className="mt-1 block">
      {marks.shared ? (
        <>
          <path d="M2 2.5h12" stroke="#232C28" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M2 6.5h12" stroke="#963F30" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : marks.busy ? (
        <circle cx="8" cy="4" r="2" fill="#232C28" />
      ) : null}
    </svg>
  );
}

function dayName(date: string, marks: DayMarks) {
  const meaning = marks.shared ? "shared class or contest" : marks.busy ? "has plans" : "nothing planned";
  return `${formatLongDate(date)}, ${meaning}`;
}

/** Seven equal day targets on one raised sheet; the selected underline glides between them. */
function DayStrip({
  days,
  today,
  date,
  marks,
  onPick,
}: {
  days: Agenda[];
  today: string;
  date: string;
  marks: DayMarks[];
  onPick: (date: string) => void;
}) {
  const { reduced } = useCalmMotion();
  return (
    <div className="raised overflow-x-auto p-1">
      <div className="grid min-w-[308px] grid-cols-7">
        {days.map((d, i) => {
          const selected = d.date === date;
          return (
            <button
              key={d.date}
              type="button"
              aria-pressed={selected}
              aria-current={d.date === today ? "date" : undefined}
              aria-label={dayName(d.date, marks[i])}
              onClick={() => onPick(d.date)}
              className={DAY}
            >
              {selected ? (
                <motion.span
                  layoutId={reduced ? undefined : "week-selected-day"}
                  aria-hidden="true"
                  data-testid="selected-day"
                  transition={calmTransition(reduced, "spring")}
                  className="absolute inset-0 rounded-[10px] border-b-2 border-pine bg-mint"
                />
              ) : null}
              <span
                className={cn("relative text-[0.75rem] leading-4", selected ? "text-pine" : "text-graphite")}
              >
                {WEEKDAYS[i]}
              </span>
              <span
                className={cn(
                  "relative text-[1rem] leading-6 tabular-nums",
                  selected ? "font-bold text-ink" : "font-semibold text-ink",
                  d.date === today && !selected ? "underline decoration-rule underline-offset-4" : "",
                )}
              >
                {Number(d.date.slice(8))}
              </span>
              <span className="relative">
                <Marks marks={marks[i]} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Week paging, the seven-day strip and the person filter at the top of Week. */
export function WeekNav({
  me,
  days,
  monday,
  date,
  marks,
  onDate,
  who,
  onWho,
}: {
  me: Me;
  days: Agenda[];
  monday: string;
  date: string;
  marks: DayMarks[];
  onDate: (date: string) => void;
  who: WhoFilter;
  onWho: (who: WhoFilter) => void;
}) {
  const router = useRouter();
  const people: [WhoFilter, string][] = [
    ["both", "Both"],
    [me.id, "You"],
    [me.partner.id, me.partner.nickname],
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={PAGE_BUTTON}
          aria-label="Previous week"
          onClick={() => router.push(`/week?date=${addDays(monday, -7)}`)}
        >
          <Chevron dir="left" />
        </button>
        <p className="min-w-0 flex-1 text-center text-[1rem] leading-6 font-semibold text-ink tabular-nums">
          <span className="max-[374px]:hidden">{weekRange(monday)}</span>
          <span className="min-[375px]:hidden">{weekRange(monday, true)}</span>
        </p>
        {date === me.today ? null : (
          <button type="button" className="btn-ghost shrink-0" onClick={() => router.push("/week")}>
            Today
          </button>
        )}
        <button
          type="button"
          className={PAGE_BUTTON}
          aria-label="Next week"
          onClick={() => router.push(`/week?date=${addDays(monday, 7)}`)}
        >
          <Chevron />
        </button>
      </div>
      <DayStrip
        days={days}
        today={me.today}
        date={date}
        marks={marks}
        onPick={(d) => {
          onDate(d);
          // The URL keeps the choice for reloads without remounting the page, so the underline can glide.
          window.history.replaceState(null, "", `/week?date=${d}`);
        }}
      />
      <div role="group" aria-label="Filter by person" className="inline-flex rounded-[10px] bg-tint p-1">
        {people.map(([w, name]) => {
          const tone =
            who === w ? "bg-sheet font-semibold text-ink shadow-[0_1px_0_#DADDD4]" : "text-graphite";
          return (
            <button
              key={w}
              type="button"
              aria-pressed={who === w}
              onClick={() => onWho(w)}
              className={`min-h-[44px] rounded-[8px] px-4 text-[0.875rem] hover:text-ink ${tone}`}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
