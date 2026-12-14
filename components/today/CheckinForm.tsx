"use client";

import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client/api";
import type { ApiResource } from "@/lib/client/hooks/useApi";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Checkin } from "@/lib/types";
import { CheckIcon, ChevronRightIcon } from "@/components/icons";
import { ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { EmojiScale, type ScaleOption } from "./checkin/EmojiScale";

const ENERGY_OPTIONS: ScaleOption[] = [
  { value: 1, caption: "Drained" },
  { value: 2, caption: "Low" },
  { value: 3, caption: "Okay" },
  { value: 4, caption: "Good" },
  { value: 5, caption: "Electric" },
];

const MOOD_OPTIONS: ScaleOption[] = [
  { value: 1, caption: "Rough" },
  { value: 2, caption: "Meh" },
  { value: 3, caption: "Fine" },
  { value: 4, caption: "Good" },
  { value: 5, caption: "Glowing" },
];

/** Half hours of focus already logged today, used when the check-in has no hours yet. */
function focusedHours(minutes: number): string {
  const hours = Math.round((minutes / 60) * 2) / 2;
  return hours > 0 ? String(hours) : "";
}

function CheckinFields({
  date,
  initial,
  focusMinutes,
  onSaved,
}: {
  date: string;
  initial: Checkin | null;
  focusMinutes: number;
  onSaved: () => void;
}) {
  const [energy, setEnergy] = useState(initial?.energy ?? 3);
  const [mood, setMood] = useState(initial?.mood ?? 3);
  const [hours, setHours] = useState(initial && initial.hours > 0 ? String(initial.hours) : focusedHours(focusMinutes));
  const [wins, setWins] = useState(initial?.wins ?? "");
  const [blockers, setBlockers] = useState(initial?.blockers ?? "");
  const [tomorrow, setTomorrow] = useState(initial?.tomorrow ?? "");
  const [more, setMore] = useState(Boolean(initial && (initial.hours > 0 || initial.blockers)));
  const [saved, setSaved] = useState(Boolean(initial));
  const save = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.pending) return;
    setSaved(false);
    await save.run(async () => {
      await api.putCheckin(date, { energy, mood, hours: Number(hours) > 0 ? Number(hours) : 0, wins, blockers, tomorrow });
      setSaved(true);
      onSaved();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EmojiScale label="Energy" value={energy} onChange={setEnergy} options={ENERGY_OPTIONS} />
      <EmojiScale label="Mood" value={mood} onChange={setMood} options={MOOD_OPTIONS} />
      <div>
        <label htmlFor="checkin-wins" className="field-label">Wins today</label>
        <textarea id="checkin-wins" rows={2} value={wins} onChange={(event) => setWins(event.target.value)}
          placeholder="However small." className="field resize-y" />
      </div>
      <div>
        <label htmlFor="checkin-tomorrow" className="field-label">Tomorrow</label>
        <textarea id="checkin-tomorrow" rows={2} value={tomorrow} onChange={(event) => setTomorrow(event.target.value)}
          placeholder="The first thing you will do" className="field resize-y" />
      </div>

      <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-[0.8125rem] text-muted hover:text-chalk"
        aria-expanded={more} aria-controls="checkin-more" onClick={() => setMore((open) => !open)}>
        <span aria-hidden="true" className={more ? "rotate-90" : ""}>›</span>
        <span>{more ? "Less" : "More"}</span>
      </button>
      <div id="checkin-more" hidden={!more} className="space-y-4">
        <div className="max-w-[10rem]">
          <label htmlFor="checkin-hours" className="field-label">Focused hours</label>
          <input id="checkin-hours" type="number" min={0} max={24} step={0.5} inputMode="decimal" value={hours}
            onChange={(event) => setHours(event.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="checkin-blockers" className="field-label">Blockers</label>
          <textarea id="checkin-blockers" rows={2} value={blockers} onChange={(event) => setBlockers(event.target.value)}
            placeholder="What got in the way?" className="field resize-y" />
        </div>
      </div>

      {save.error ? <ErrorNote message={save.error} onDismiss={save.reset} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={save.pending} data-testid="checkin-save">
          {save.pending ? "Saving…" : saved ? "Update check-in" : "Save check-in"}
        </button>
        <span role="status" className={saved && !save.pending ? "inline-flex items-center gap-1.5 text-xs font-medium text-team-text" : "sr-only"}>
          {saved && !save.pending ? (
            <>
              <CheckIcon size={14} />
              Checked in.
            </>
          ) : null}
        </span>
      </div>
    </form>
  );
}

const noSubscribe = () => () => {};

/** Evening: from 6 pm the quiet button becomes a card that asks how the day went. */
function useEvening(): boolean {
  return useSyncExternalStore(noSubscribe, () => new Date().getHours() >= 18, () => false);
}

export default function CheckinForm({
  date,
  checkin,
  focusMinutes,
  onSaved,
}: {
  date: string;
  checkin: ApiResource<Checkin | null>;
  focusMinutes: number;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const evening = useEvening();
  const done = checkin.data !== null;
  const key = `${date}:${checkin.loading ? "loading" : done ? "saved" : "fresh"}`;
  const asCard = evening && !done && !checkin.loading;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-testid="checkin-open"
        className={asCard
          ? "col-span-2 flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-team/40 bg-team/10 px-4 text-left font-medium text-chalk order-first"
          : "btn-ghost w-full justify-center"}
      >
        {asCard ? "How did today go?" : done ? <><CheckIcon size={15} />Checked in</> : "Check in"}
        {asCard ? <ChevronRightIcon size={16} /> : null}
      </button>

      <Sheet open={open} title="How did today go?" onClose={() => setOpen(false)}>
        {checkin.loading && !checkin.data ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : checkin.error && !checkin.data ? (
          <ErrorNote message={checkin.error} onRetry={checkin.reload} />
        ) : (
          <CheckinFields key={key} date={date} initial={checkin.data} focusMinutes={focusMinutes} onSaved={onSaved} />
        )}
      </Sheet>
    </>
  );
}
