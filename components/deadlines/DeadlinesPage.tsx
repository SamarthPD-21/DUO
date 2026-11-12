"use client";

import { useId, useState } from "react";
import { api, type DeadlineInput } from "@/lib/client/api";
import { formatShortDate, todayISO } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks";
import { MEMBERS, TEAM_COLOR, hexToRgba } from "@/lib/client/theme";
import type { Deadline } from "@/lib/types";
import {
  CalendarIcon,
  CheckIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";

function whoTone(who: Deadline["who"]): { label: string; color: string } {
  if (who === "both") return { label: "Both", color: TEAM_COLOR };
  return { label: MEMBERS[who].nickname, color: MEMBERS[who].accent };
}

function DeadlineForm({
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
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
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${uid}-date`} className="field-label">
              Date
            </label>
            <input
              id={`${uid}-date`}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="field"
              required
            />
          </div>
          <div>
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

      {error ? <ErrorNote message={error} /> : null}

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

function DeadlineRow({
  deadline,
  past,
  editing,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: {
  deadline: Deadline;
  past: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (input: DeadlineInput) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const tone = whoTone(deadline.who);
  const countdownLabel =
    deadline.daysLeft === 0
      ? "today"
      : deadline.daysLeft === 1
        ? "day"
        : "days";

  async function handleDelete() {
    if (deleting) return;
    if (!window.confirm(`Delete "${deadline.title}"?`)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete();
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <li
      className={`rounded-2xl border p-4 transition ${
        past
          ? "border-white/[0.05] bg-white/[0.015] opacity-70"
          : "border-white/[0.08] bg-white/[0.03] hover:border-white/15"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="grid w-16 shrink-0 place-items-center rounded-xl border px-1 py-2 text-center"
          style={{
            borderColor: hexToRgba(tone.color, 0.25),
            backgroundColor: hexToRgba(tone.color, 0.1),
          }}
        >
          <span className="font-display text-2xl font-bold leading-none tabular-nums text-white">
            {past ? Math.abs(deadline.daysLeft) : deadline.daysLeft}
          </span>
          <span className="mt-1 text-[0.52rem] font-semibold uppercase tracking-[0.1em] text-white/40">
            {past ? "days ago" : countdownLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`font-display text-sm font-semibold leading-snug ${
              past ? "text-white/55" : "text-white"
            }`}
          >
            {deadline.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className="badge"
              style={{
                backgroundColor: hexToRgba(tone.color, 0.12),
                color: tone.color,
              }}
            >
              {tone.label}
            </span>
            <span className="text-[0.68rem] text-white/35">
              {formatShortDate(deadline.date)}
            </span>
            {deadline.isEstimate ? (
              <span className="badge border border-amber-400/30 bg-amber-500/10 text-amber-200">
                estimate – verify
              </span>
            ) : null}
          </div>
          {deadline.note ? (
            <p className="mt-1.5 text-xs text-muted">{deadline.note}</p>
          ) : null}
        </div>

        {!editing ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="btn-icon size-8"
              aria-label={`Edit ${deadline.title}`}
              onClick={onEdit}
            >
              <PencilIcon size={14} />
            </button>
            <button
              type="button"
              className="btn-icon size-8 hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300"
              aria-label={`Delete ${deadline.title}`}
              onClick={() => void handleDelete()}
              disabled={deleting}
            >
              <TrashIcon size={14} />
            </button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4 border-t border-white/[0.07] pt-4">
          <DeadlineForm
            initial={deadline}
            submitLabel="Save changes"
            onSubmit={onSave}
            onCancel={onCancelEdit}
          />
        </div>
      ) : null}

      {deleteError ? (
        <div className="mt-3">
          <ErrorNote message={deleteError} />
        </div>
      ) : null}
    </li>
  );
}

export default function DeadlinesPage() {
  const deadlines = useApi<Deadline[]>("deadlines", () => api.getDeadlines());
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const list = deadlines.data ?? [];
  const upcoming = list
    .filter((deadline) => deadline.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const past = list
    .filter((deadline) => deadline.daysLeft < 0)
    .sort((a, b) => b.daysLeft - a.daysLeft);

  async function createDeadline(input: DeadlineInput) {
    await api.createDeadline(input);
    setAdding(false);
    deadlines.reload();
  }

  async function saveDeadline(id: number, input: DeadlineInput) {
    await api.updateDeadline(id, input);
    setEditingId(null);
    deadlines.reload();
  }

  return (
    <div className="animate-fade-up space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Shared calendar</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Deadlines, <span className="text-gradient">counted down.</span>
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted">
            Estimates are labeled. The clock is honest. Verify dates when the real
            announcements drop — then move the bricks early.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setAdding((value) => !value)}
          aria-expanded={adding}
        >
          <PlusIcon size={15} />
          {adding ? "Close" : "Add deadline"}
        </button>
      </header>

      {adding ? (
        <SectionCard>
          <SectionHeader
            icon={<CalendarIcon size={17} />}
            title="New deadline"
            hint="Shared by default. Assign it to one person if it is personal."
          />
          <DeadlineForm
            initial={null}
            submitLabel="Add deadline"
            onSubmit={createDeadline}
            onCancel={() => setAdding(false)}
          />
        </SectionCard>
      ) : null}

      <SectionCard>
        <SectionHeader
          icon={<CalendarIcon size={17} />}
          title="On the radar"
          hint={
            upcoming.length > 0
              ? `${upcoming.length} ahead. Plenty of time to start — use it.`
              : "Nothing ahead right now."
          }
        />

        {deadlines.loading && !deadlines.data ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : deadlines.error && !deadlines.data ? (
          <ErrorNote message={deadlines.error} onRetry={deadlines.reload} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            emoji="🗓️"
            title="No deadlines ahead."
            hint="Rare air. Add what's coming so future-you does not get ambushed."
            action={
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => setAdding(true)}
              >
                <PlusIcon size={13} />
                Add one
              </button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {upcoming.map((deadline) => (
              <DeadlineRow
                key={deadline.id}
                deadline={deadline}
                past={false}
                editing={editingId === deadline.id}
                onEdit={() => setEditingId(deadline.id)}
                onCancelEdit={() => setEditingId(null)}
                onSave={(input) => saveDeadline(deadline.id, input)}
                onDelete={async () => {
                  await api.deleteDeadline(deadline.id);
                  deadlines.reload();
                }}
              />
            ))}
          </ul>
        )}

        {past.length > 0 ? (
          <div className="mt-7">
            <p className="eyebrow">Past</p>
            <ul className="mt-2 space-y-2">
              {past.map((deadline) => (
                <DeadlineRow
                  key={deadline.id}
                  deadline={deadline}
                  past
                  editing={editingId === deadline.id}
                  onEdit={() => setEditingId(deadline.id)}
                  onCancelEdit={() => setEditingId(null)}
                  onSave={(input) => saveDeadline(deadline.id, input)}
                  onDelete={async () => {
                    await api.deleteDeadline(deadline.id);
                    deadlines.reload();
                  }}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}
