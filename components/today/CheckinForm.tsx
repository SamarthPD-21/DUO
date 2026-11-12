"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { relativeDate } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks";
import type { Checkin } from "@/lib/types";
import { CheckIcon } from "@/components/icons";
import {
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";

const ENERGY_OPTIONS = [
  { value: 1, emoji: "😵", caption: "Drained" },
  { value: 2, emoji: "😴", caption: "Low" },
  { value: 3, emoji: "😐", caption: "Okay" },
  { value: 4, emoji: "⚡", caption: "Good" },
  { value: 5, emoji: "🔥", caption: "Electric" },
];

const MOOD_OPTIONS = [
  { value: 1, emoji: "😞", caption: "Rough" },
  { value: 2, emoji: "😕", caption: "Meh" },
  { value: 3, emoji: "🙂", caption: "Fine" },
  { value: 4, emoji: "😄", caption: "Good" },
  { value: 5, emoji: "🤩", caption: "Glowing" },
];

function EmojiScale({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  options: Array<{ value: number; emoji: string; caption: string }>;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            aria-label={`${label}: ${option.value} of 5 — ${option.caption}`}
            onClick={() => onChange(option.value)}
            className={`grid h-11 flex-1 place-items-center rounded-xl border text-xl transition ${
              value === option.value
                ? "border-violet-400/60 bg-violet-500/15 shadow-[0_0_24px_-8px_rgba(139,92,246,0.8)]"
                : "border-white/10 bg-white/[0.03] opacity-60 hover:border-white/20 hover:opacity-100"
            }`}
          >
            <span aria-hidden="true">{option.emoji}</span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[0.68rem] text-white/35">
        {selected ? selected.caption : "Pick one"}
      </p>
    </fieldset>
  );
}

function CheckinFormInner({
  date,
  initial,
  onSaved,
}: {
  date: string;
  initial: Checkin | null;
  onSaved: () => void;
}) {
  const [energy, setEnergy] = useState(initial?.energy ?? 3);
  const [mood, setMood] = useState(initial?.mood ?? 3);
  const [hours, setHours] = useState(
    initial && initial.hours > 0 ? String(initial.hours) : "",
  );
  const [wins, setWins] = useState(initial?.wins ?? "");
  const [blockers, setBlockers] = useState(initial?.blockers ?? "");
  const [tomorrow, setTomorrow] = useState(initial?.tomorrow ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(Boolean(initial));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setSaved(false);

    try {
      await api.putCheckin(date, {
        energy,
        mood,
        hours: Number(hours) > 0 ? Number(hours) : 0,
        wins,
        blockers,
        tomorrow,
      });
      setSaved(true);
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <EmojiScale
          label="Energy"
          value={energy}
          onChange={setEnergy}
          options={ENERGY_OPTIONS}
        />
        <EmojiScale
          label="Mood"
          value={mood}
          onChange={setMood}
          options={MOOD_OPTIONS}
        />
      </div>

      <div className="max-w-[10rem]">
        <label htmlFor="checkin-hours" className="field-label">
          Focused hours
        </label>
        <input
          id="checkin-hours"
          type="number"
          min={0}
          max={24}
          step={0.5}
          inputMode="decimal"
          value={hours}
          onChange={(event) => setHours(event.target.value)}
          placeholder="e.g. 4.5"
          className="field"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="checkin-wins" className="field-label">
            Wins today
          </label>
          <textarea
            id="checkin-wins"
            rows={2}
            value={wins}
            onChange={(event) => setWins(event.target.value)}
            placeholder="However small — write it down."
            className="field resize-y"
          />
        </div>
        <div>
          <label htmlFor="checkin-blockers" className="field-label">
            Blockers
          </label>
          <textarea
            id="checkin-blockers"
            rows={2}
            value={blockers}
            onChange={(event) => setBlockers(event.target.value)}
            placeholder="What got in the way? Name it."
            className="field resize-y"
          />
        </div>
      </div>

      <div>
        <label htmlFor="checkin-tomorrow" className="field-label">
          Top 3 for tomorrow
        </label>
        <textarea
          id="checkin-tomorrow"
          rows={3}
          value={tomorrow}
          onChange={(event) => setTomorrow(event.target.value)}
          placeholder={"1. …\n2. …\n3. …"}
          className="field resize-y"
        />
      </div>

      {error ? <ErrorNote message={error} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : saved ? "Update check-in" : "Save check-in"}
        </button>
        {saved && !busy ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <CheckIcon size={14} />
            Checked in. Honest data wins.
          </span>
        ) : null}
      </div>
    </form>
  );
}

export default function CheckinForm({
  date,
  onSaved,
}: {
  date: string;
  onSaved: () => void;
}) {
  const checkin = useApi<Checkin | null>(`checkin:${date}`, () =>
    api.getCheckin(date),
  );

  const key = `${date}:${checkin.loading ? "loading" : checkin.data ? "saved" : "fresh"}`;

  return (
    <SectionCard>
      <SectionHeader
        icon={<span aria-hidden="true">🌙</span>}
        title="Evening check-in"
        hint={`${relativeDate(date)} · close the loop before you close the laptop`}
      />

      {checkin.loading && !checkin.data ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : checkin.error && !checkin.data ? (
        <ErrorNote message={checkin.error} onRetry={checkin.reload} />
      ) : (
        <CheckinFormInner
          key={key}
          date={date}
          initial={checkin.data}
          onSaved={onSaved}
        />
      )}
    </SectionCard>
  );
}
