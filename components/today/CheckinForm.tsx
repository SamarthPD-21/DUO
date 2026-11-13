"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { relativeDate } from "@/lib/client/date";
import type { ApiResource } from "@/lib/client/hooks/useApi";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Checkin } from "@/lib/types";
import { CheckIcon } from "@/components/icons";
import {
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import { EmojiScale, type ScaleOption } from "./checkin/EmojiScale";

const ENERGY_OPTIONS: ScaleOption[] = [
  { value: 1, emoji: "😵", caption: "Drained" },
  { value: 2, emoji: "😴", caption: "Low" },
  { value: 3, emoji: "😐", caption: "Okay" },
  { value: 4, emoji: "⚡", caption: "Good" },
  { value: 5, emoji: "🔥", caption: "Electric" },
];

const MOOD_OPTIONS: ScaleOption[] = [
  { value: 1, emoji: "😞", caption: "Rough" },
  { value: 2, emoji: "😕", caption: "Meh" },
  { value: 3, emoji: "🙂", caption: "Fine" },
  { value: 4, emoji: "😄", caption: "Good" },
  { value: 5, emoji: "🤩", caption: "Glowing" },
];

function CheckinFields({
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
  const [saved, setSaved] = useState(Boolean(initial));
  const save = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.pending) return;
    setSaved(false);

    await save.run(async () => {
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
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

      {save.error ? <ErrorNote message={save.error} onDismiss={save.reset} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="btn-primary"
          disabled={save.pending}
          data-testid="checkin-save"
        >
          {save.pending ? "Saving…" : saved ? "Update check-in" : "Save check-in"}
        </button>
        <span
          role="status"
          className={
            saved && !save.pending
              ? "inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300"
              : "sr-only"
          }
        >
          {saved && !save.pending ? (
            <>
              <CheckIcon size={14} />
              Checked in. Honest data wins.
            </>
          ) : null}
        </span>
      </div>
    </form>
  );
}

export default function CheckinForm({
  date,
  checkin,
  onSaved,
}: {
  date: string;
  checkin: ApiResource<Checkin | null>;
  onSaved: () => void;
}) {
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
        <CheckinFields
          key={key}
          date={date}
          initial={checkin.data}
          onSaved={onSaved}
        />
      )}
    </SectionCard>
  );
}
