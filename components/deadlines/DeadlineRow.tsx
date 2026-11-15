"use client";

import { useEffect, useRef, useState } from "react";
import type { DeadlineInput } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { whoTone } from "@/lib/client/theme";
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
    <li className="py-3">
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0 text-center">
          <span
            className={`block font-display text-3xl leading-none font-extrabold tabular-nums ${
              past ? "text-faint" : "text-chalk"
            }`}
            style={{ fontVariationSettings: '"wdth" 85' }}
          >
            {past ? Math.abs(deadline.daysLeft) : deadline.daysLeft}
          </span>
          <span className="mt-1 block text-xs text-faint">
            {past
              ? deadline.daysLeft === -1
                ? "day ago"
                : "days ago"
              : countdownLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`text-[0.95rem] font-medium leading-snug ${
              past ? "text-soft" : "text-chalk"
            }`}
          >
            {deadline.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-soft">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: tone.color }} />
              {tone.label}
            </span>
            <span className="text-xs text-faint">
              {formatShortDate(deadline.date)}
            </span>
            {deadline.isEstimate ? (
              <span className="badge border border-samu/40 text-samu-text">
                Estimate, verify
              </span>
            ) : null}
            {past ? (
              <span className="badge border border-line text-faint">
                Past
              </span>
            ) : null}
          </div>
          {deadline.note ? (
            <p className="mt-1.5 text-xs text-muted">{deadline.note}</p>
          ) : null}
        </div>

        {!editing ? (
          <div className="flex shrink-0 items-center">
            <IconButton
              ref={editRef}
              label={`Edit ${deadline.title}`}
              onClick={onEdit}
            >
              <PencilIcon size={16} />
            </IconButton>
            <IconButton
              label={`Delete ${deadline.title}`}
              tone="danger"
              onClick={() => setConfirming(true)}
              disabled={deleting}
            >
              <TrashIcon size={16} />
            </IconButton>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4 border-t border-line pt-4">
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
