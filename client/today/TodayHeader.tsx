"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { formatLongDate } from "@/client/core/dates";
import type { Day } from "@/shared/types";
import { Wave } from "./Wave";

/** Two pen strokes under the date, drawn once the first task of the day is done. */
function DateInk({ marked, drawing }: { marked: boolean; drawing: number | null }) {
  if (!marked && drawing === null) return <div className="mt-1 h-[10px]" aria-hidden="true" />;
  return (
    <svg
      key={drawing ?? "rest"}
      aria-hidden="true"
      data-testid="date-ink"
      data-state={drawing === null ? "rest" : "drawing"}
      width="72"
      height="10"
      viewBox="0 0 72 10"
      strokeWidth="1.8"
      strokeLinecap="round"
      className={drawing === null ? "mt-1 block" : "duo-mark mt-1 block"}
    >
      <line x1="1" y1="2" x2="44" y2="2" className="stroke-ink" />
      <line x1="1" y1="8" x2="62" y2="8" className="stroke-clay" />
    </svg>
  );
}

type Option = { label: string; onChoose: () => void };

function DayOptions({ options }: { options: Option[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (menu.current) menu.current.open = false;
  };
  return (
    <details
      ref={menu}
      data-testid="day-options"
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        close();
        menu.current?.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label="Day options"
        className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-graphite hover:bg-tint hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
          <circle cx="4" cy="10" r="1.7" />
          <circle cx="10" cy="10" r="1.7" />
          <circle cx="16" cy="10" r="1.7" />
        </svg>
      </summary>
      <div className="raised absolute right-0 z-10 mt-1 w-48 px-4 py-1">
        {options.map(({ label, onChoose }) => (
          <button
            key={label}
            type="button"
            className="block min-h-[44px] w-full text-left text-ink hover:text-pine"
            onClick={() => {
              close();
              onChoose();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}

export function TodayHeader({
  day,
  ink,
  onIntention,
  onCheckin,
}: {
  day: Day;
  /** Set while the strokes are being drawn. */
  ink: number | null;
  onIntention: () => void;
  onCheckin: () => void;
}) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const { today } = day.me;
  const open = (date: string) => router.push(date === today ? "/" : `/?date=${date}`);

  function pickDate() {
    const input = picker.current;
    if (!input) return;
    // Older browsers have no showPicker.
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  }
  const mission = day.members[day.me.id].mission;

  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">
            <button type="button" className="text-left hover:text-pine" onClick={pickDate}>
              {formatLongDate(day.date)}
            </button>
          </h1>
          <Wave owner={day.me.id} today={today} />
          <input
            ref={picker}
            type="date"
            className="sr-only"
            tabIndex={-1}
            aria-label="Pick a date"
            value={day.date}
            onChange={(event) => {
              if (event.target.value) open(event.target.value);
            }}
          />
          {day.date === today ? null : (
            <button type="button" className="btn-link" onClick={() => open(today)}>
              Today
            </button>
          )}
        </div>
        <DateInk marked={day.marked} drawing={ink} />
      </div>
      <DayOptions
        options={[
          { label: "Pick a date", onChoose: pickDate },
          { label: mission ? "Edit intention" : "Set intention", onChoose: onIntention },
          ...(day.date <= today ? [{ label: "Check in", onChoose: onCheckin }] : []),
        ]}
      />
    </div>
  );
}
