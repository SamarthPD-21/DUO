"use client";

import { useId, useState } from "react";
import { ErrorNote } from "@/components/ui";
import { TrackSelect } from "@/components/ui/TrackSelect";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";
import type { TimeBlockInput, Track } from "@/lib/types";
import { BLOCK_KINDS, type BlockKind, toMinutes } from "./planUtils";

export function BlockForm({
  defaultDate,
  tracks,
  onSubmit,
}: {
  defaultDate: string;
  tracks: Track[];
  onSubmit: (input: TimeBlockInput) => Promise<void>;
}) {
  const uid = useId();
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [title, setTitle] = useState("");
  const [trackId, setTrackId] = useState<number | null>(null);
  const [kind, setKind] = useState<BlockKind>("focus");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Say what the block is for.");
      return;
    }
    if (!date) {
      setError("Pick a day for the block.");
      return;
    }
    if (!start || !end || toMinutes(start) >= toMinutes(end)) {
      setError("The block has to end after it starts.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ date, start, end, title: trimmed, trackId, kind });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${uid}-title`} className="field-label">What</label>
        <input
          id={`${uid}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          placeholder="e.g. GSoC proposal draft"
          className="field"
          data-testid="block-title"
        />
      </div>

      <div>
        <label htmlFor={`${uid}-date`} className="field-label">Day</label>
        <input
          id={`${uid}-date`}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="field tabular"
          required
          data-testid="block-date"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${uid}-start`} className="field-label">Starts</label>
          <input
            id={`${uid}-start`}
            type="time"
            value={start}
            onChange={(event) => setStart(event.target.value)}
            className="field tabular"
            required
            data-testid="block-start"
          />
        </div>
        <div>
          <label htmlFor={`${uid}-end`} className="field-label">Ends</label>
          <input
            id={`${uid}-end`}
            type="time"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            className="field tabular"
            required
            data-testid="block-end"
          />
        </div>
      </div>

      <fieldset>
        <legend className="field-label">Kind</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {BLOCK_KINDS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={kind === option.value}
              onClick={() => setKind(option.value)}
              className={cn("chip justify-center px-0", kind === option.value && "chip-active")}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${uid}-track`} className="field-label">Track</label>
        <TrackSelect id={`${uid}-track`} value={trackId} onChange={setTrackId} tracks={tracks} />
      </div>

      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}

      <div className="flex justify-end">
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving} data-testid="block-save">
          {saving ? "Saving…" : "Add block"}
        </button>
      </div>
    </form>
  );
}
