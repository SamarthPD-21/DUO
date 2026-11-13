"use client";

import { useId, useState } from "react";
import type { DeadlineInput } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import type { Deadline } from "@/lib/types";
import { CheckIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";

export function DeadlineForm({
  initial,
  defaultDate,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Deadline | null;
  defaultDate?: string;
  submitLabel: string;
  onSubmit: (input: DeadlineInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const uid = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? defaultDate ?? todayISO());
  const [who, setWho] = useState<DeadlineInput["who"]>(initial?.who ?? "both");
  const [note, setNote] = useState(initial?.note ?? "");
  const [isEstimate, setIsEstimate] = useState(initial?.isEstimate ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        date,
        who,
        note,
        isEstimate,
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${uid}-title`} className="field-label">
            Title
          </label>
          <input
            id={`${uid}-title`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. GSoC applications close"
            maxLength={180}
            className="field"
            autoFocus
          />
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <div className="min-w-0">
            <label htmlFor={`${uid}-date`} className="field-label">
              Date
            </label>
            <input
              id={`${uid}-date`}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="field min-w-0"
              required
            />
          </div>
          <div className="min-w-0">
            <label htmlFor={`${uid}-who`} className="field-label">
              Who
            </label>
            <select
              id={`${uid}-who`}
              value={who}
              onChange={(event) =>
                setWho(event.target.value as DeadlineInput["who"])
              }
              className="field"
            >
              <option value="both">Both</option>
              <option value="samu">Samu</option>
              <option value="sansu">Sansu</option>
            </select>
          </div>
        </div>
      </div>

      <div>
        <label htmlFor={`${uid}-note`} className="field-label">
          Note
        </label>
        <input
          id={`${uid}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Link, timezone or a reminder to verify"
          maxLength={280}
          className="field"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-xs text-soft">
        <input
          type="checkbox"
          checked={isEstimate}
          onChange={(event) => setIsEstimate(event.target.checked)}
          className="size-4 rounded accent-amber-400"
        />
        This date is an estimate — verify it later
      </label>

      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}

      <div className="flex gap-2">
        <button
          type="submit"
          className="btn-primary"
          disabled={busy || title.trim().length === 0 || !date}
        >
          <CheckIcon size={15} />
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            className="btn-ghost"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
