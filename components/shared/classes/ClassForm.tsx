"use client";

import { useId, useState } from "react";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";
import type { ClassInput, ClassSlot, UserId } from "@/lib/types";
import { ErrorNote } from "@/components/ui";
import { toMinutes, WEEKDAYS } from "./schedule";

const WHO: Array<{ value: UserId | "both"; label: string }> = [
  { value: "samu", label: "Samu" },
  { value: "sansu", label: "Sansu" },
  { value: "both", label: "Both" },
];

export function ClassForm({
  initial,
  defaultWeekday,
  defaultWho,
  submitLabel,
  onSubmit,
  onDelete,
}: {
  initial: ClassSlot | null;
  defaultWeekday: number;
  defaultWho: UserId | "both";
  submitLabel: string;
  onSubmit: (input: ClassInput) => Promise<void>;
  onDelete?: () => void;
}) {
  const uid = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [weekday, setWeekday] = useState<number>(initial?.weekday ?? defaultWeekday);
  const [start, setStart] = useState(initial?.start ?? "09:00");
  const [end, setEnd] = useState(initial?.end ?? "10:00");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [who, setWho] = useState<UserId | "both">(initial?.who ?? defaultWho);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Give the class a name.");
      return;
    }
    if (!start || !end || toMinutes(start) >= toMinutes(end)) {
      setError("The class has to end after it starts.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ title: trimmed, weekday, start, end, location: location.trim(), who, note: note.trim() });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${uid}-title`} className="field-label">Title</label>
        <input
          id={`${uid}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          placeholder="e.g. Operating Systems"
          className="field"
          data-testid="class-title"
        />
      </div>

      <fieldset>
        <legend className="field-label">Day</legend>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <button
              key={day.value}
              type="button"
              aria-pressed={weekday === day.value}
              title={day.long}
              onClick={() => setWeekday(day.value)}
              className={cn("chip justify-center px-0", weekday === day.value && "chip-active")}
            >
              {day.short}
            </button>
          ))}
        </div>
      </fieldset>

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
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${uid}-location`} className="field-label">Where</label>
        <input
          id={`${uid}-location`}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          maxLength={80}
          placeholder="Room, building or link"
          className="field"
        />
      </div>

      <fieldset>
        <legend className="field-label">Whose class</legend>
        <div className="flex gap-2">
          {WHO.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={who === option.value}
              onClick={() => setWho(option.value)}
              className={cn("chip flex-1 justify-center", who === option.value && "chip-active")}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${uid}-note`} className="field-label">Note</label>
        <textarea
          id={`${uid}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Professor, what to bring, anything useful"
          className="field resize-y"
        />
      </div>

      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {onDelete ? (
          <button type="button" className="btn-ghost text-danger hover:text-danger" onClick={onDelete}>
            Delete class
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="btn-primary" disabled={saving} data-testid="class-save">
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
