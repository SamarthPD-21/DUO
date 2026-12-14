"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addDays, formatShortDate, isToday, relativeDate, todayISO } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { MEMBERS } from "@/lib/client/theme";
import type { Me } from "@/lib/types";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { BrickWall } from "@/components/ui/BrickWall";

export interface Progress {
  done: number;
  total: number;
}

function percent({ done, total }: Progress) {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

function MissionField({
  mission,
  editable,
  onSave,
}: {
  mission: string;
  editable: boolean;
  onSave: (next: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // After saving or cancelling, focus goes back to the mission button instead of the page body.
  useEffect(() => {
    if (draft !== null || !returnFocus.current) return;
    returnFocus.current = false;
    editButton.current?.focus();
  }, [draft]);

  function close() {
    returnFocus.current = true;
    setError(null);
    setDraft(null);
  }

  async function commit() {
    if (draft === null || savingRef.current) return;
    const next = draft.trim();
    if (next === mission) {
      close();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave(next);
      close();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (draft !== null) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void commit();
        }}
      >
        <label htmlFor="mission" className="sr-only">Today&apos;s mission</label>
        <input
          id="mission"
          autoFocus
          value={draft}
          maxLength={140}
          readOnly={saving}
          aria-busy={saving || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "mission-error" : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
          placeholder="What would make today a win?"
          data-testid="mission-input"
          className="w-full border-b-2 border-team bg-transparent pb-1 font-display text-2xl font-bold text-chalk outline-none placeholder:text-faint sm:text-3xl"
        />
        {error ? (
          <p id="mission-error" role="alert" className="mt-2 text-sm text-danger">
            Couldn&apos;t save the mission: {error}
          </p>
        ) : null}
      </form>
    );
  }

  const text = mission || (editable ? "What would make today a win?" : "No mission set");
  const className = `block w-full text-left font-display text-2xl font-bold sm:text-3xl ${
    mission ? "text-chalk" : "text-faint"
  }`;
  if (!editable) return <p className={className}>{text}</p>;
  return (
    <button
      ref={editButton}
      type="button"
      className={`${className} rounded-lg decoration-line-strong decoration-2 underline-offset-8 hover:underline`}
      onClick={() => setDraft(mission)}
      data-testid="mission-edit"
    >
      {text}
      <span className="sr-only"> (edit mission)</span>
    </button>
  );
}

export function DayHero({
  me,
  date,
  onDateChange,
  mission,
  onSaveMission,
  mine,
  partner,
  partnerMission,
  ready,
  dsa,
}: {
  me: Me;
  date: string;
  onDateChange: (next: string) => void;
  mission: string;
  onSaveMission: (next: string) => Promise<void>;
  mine: Progress;
  partner: Progress;
  partnerMission: string;
  ready: boolean;
  dsa: { solved: number; target: number } | null;
}) {
  const own = MEMBERS[me.id];
  const other = MEMBERS[me.partner.id];
  const today = isToday(date);
  const left = mine.total - mine.done;

  return (
    <section aria-labelledby="day-heading" className="space-y-5">
      <div className="flex items-center gap-1">
        <button type="button" className="btn-icon -ml-2" aria-label="Previous day"
          onClick={() => onDateChange(addDays(date, -1))}>
          <ChevronLeftIcon size={18} />
        </button>
        <h1 id="day-heading" className="text-sm font-medium text-muted">
          <span className="text-chalk">{relativeDate(date)}</span>, {formatShortDate(date)}
        </h1>
        <button type="button" className="btn-icon" aria-label="Next day"
          onClick={() => onDateChange(addDays(date, 1))}>
          <ChevronRightIcon size={18} />
        </button>
        {!today ? (
          <button type="button" className="chip ml-auto" onClick={() => onDateChange(todayISO())}>
            Back to today
          </button>
        ) : null}
      </div>

      <MissionField key={date} mission={mission} editable onSave={onSaveMission} />

      <div data-testid="my-progress" data-done={mine.done} data-total={mine.total} data-ready={ready}>
        <div className="mb-3 flex items-end justify-between gap-4">
          <p className="text-sm text-muted" aria-live="polite">
            {!ready ? "Loading your day" : mine.total === 0
              ? "Add a goal or a task to start your wall."
              : left === 0
                ? "Wall finished. Day won."
                : `${mine.done} of ${mine.total} done, ${left} to go`}
          </p>
          <AnimatedNumber
            value={percent(mine)}
            animate={ready}
            suffix="%"
            className="font-display text-4xl leading-none font-extrabold text-chalk sm:text-5xl"
          />
        </div>
        <BrickWall done={mine.done} total={mine.total} color={own.accent} />
        {dsa && dsa.target > 0 ? (
          <Link
            href="/dsa"
            data-testid="today-dsa-link"
            className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm text-muted transition-colors duration-150 hover:text-chalk"
          >
            DSA: {Math.min(dsa.solved, dsa.target)} of {dsa.target} today
            <ChevronRightIcon size={14} />
          </Link>
        ) : null}
      </div>

      <Link
        href="/duo"
        className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-colors duration-150 hover:border-line-strong"
        data-testid="partner-strip"
        data-done={partner.done}
        data-total={partner.total}
      >
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: other.accent }} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-chalk">
            {other.nickname}: {partner.done} of {partner.total}
          </span>
          <span className="block truncate text-xs text-faint">{partnerMission || "No mission set yet"}</span>
          <span className="sr-only">, open the team view</span>
        </span>
        <BrickWall done={partner.done} total={partner.total} color={other.accent} size="sm" className="w-24 shrink-0" />
      </Link>
    </section>
  );
}
