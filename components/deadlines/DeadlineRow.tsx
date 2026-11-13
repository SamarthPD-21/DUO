"use client";

import { useEffect, useRef, useState } from "react";
import type { DeadlineInput } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { hexToRgba, whoTone } from "@/lib/client/theme";
import type { Deadline } from "@/lib/types";
import { PencilIcon, TrashIcon } from "@/components/icons";
import { ConfirmDialog, ErrorNote, IconButton } from "@/components/ui";
import { DeadlineForm } from "./DeadlineForm";

export function DeadlineRow({
  deadline,
  past,
  editing,
  focusEdit = false,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: {
  deadline: Deadline;
  past: boolean;
  editing: boolean;
  focusEdit?: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (input: DeadlineInput) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const tone = whoTone(deadline.who);
  const countdownLabel =
    deadline.daysLeft === 0
      ? "today"
      : deadline.daysLeft === 1
        ? "day"
        : "days";

  useEffect(() => {
    if (!focusEdit) return;
    window.requestAnimationFrame(() => editRef.current?.focus());
  }, [focusEdit]);

  function focusEditButton() {
    window.requestAnimationFrame(() => editRef.current?.focus());
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete();
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <li
      className={`rounded-2xl border p-4 transition ${
        past
          ? "border-white/[0.08] bg-white/[0.02]"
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
          <span className="mt-1 text-3xs font-semibold uppercase tracking-[0.1em] text-muted">
            {past
              ? deadline.daysLeft === -1
                ? "day ago"
                : "days ago"
              : countdownLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`font-display text-sm font-semibold leading-snug ${
              past ? "text-soft" : "text-white"
            }`}
          >
            {deadline.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className="badge"
              style={{
                backgroundColor: hexToRgba(tone.color, 0.12),
                color: tone.text,
              }}
            >
              {tone.label}
            </span>
            <span className="text-2xs text-muted">
              {formatShortDate(deadline.date)}
            </span>
            {deadline.isEstimate ? (
              <span className="badge border border-amber-400/30 bg-amber-500/10 text-amber-200">
                estimate – verify
              </span>
            ) : null}
            {past ? (
              <span className="badge border border-white/10 bg-white/[0.04] text-soft">
                past
              </span>
            ) : null}
          </div>
          {deadline.note ? (
            <p className="mt-1.5 text-xs text-muted">{deadline.note}</p>
          ) : null}
        </div>

        {!editing ? (
          <div className="flex shrink-0 items-center gap-1">
            <IconButton
              ref={editRef}
              label={`Edit ${deadline.title}`}
              onClick={onEdit}
            >
              <PencilIcon size={14} />
            </IconButton>
            <IconButton
              label={`Delete ${deadline.title}`}
              tone="danger"
              onClick={() => setConfirming(true)}
              disabled={deleting}
            >
              <TrashIcon size={14} />
            </IconButton>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4 border-t border-white/[0.07] pt-4">
          <DeadlineForm
            initial={deadline}
            submitLabel="Save changes"
            onSubmit={async (input) => {
              await onSave(input);
              focusEditButton();
            }}
            onCancel={() => {
              onCancelEdit();
              focusEditButton();
            }}
          />
        </div>
      ) : null}

      {deleteError ? (
        <div className="mt-3">
          <ErrorNote message={deleteError} onDismiss={() => setDeleteError(null)} />
        </div>
      ) : null}

      <ConfirmDialog
        open={confirming}
        title="Delete this deadline?"
        description={`"${deadline.title}" will be removed from the shared calendar.`}
        confirmLabel="Delete deadline"
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirming(false)}
      />
    </li>
  );
}
