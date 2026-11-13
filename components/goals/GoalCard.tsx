"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn, hexToRgba } from "@/lib/client/theme";
import type { Goal, Track } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { CheckIcon, PencilIcon, TrashIcon } from "@/components/icons";
import { ConfirmDialog, ErrorNote, IconButton, Ring } from "@/components/ui";
import { EditGoalForm } from "./EditGoalForm";
import { MilestoneList } from "./MilestoneList";

export function GoalCard({
  goal,
  tracks,
  accent,
  readOnly,
  focusEdit = false,
  onChanged,
  onDeleted,
}: {
  goal: Goal;
  tracks: Track[];
  accent: string;
  readOnly: boolean;
  focusEdit?: boolean;
  onChanged: () => void;
  onDeleted?: (goalId: number) => void;
}) {
  const { celebrate } = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);

  const isDone = goal.status === "done";
  const doneMilestones = goal.milestones.filter((item) => item.done).length;

  useEffect(() => {
    if (!focusEdit) return;
    window.requestAnimationFrame(() => editButtonRef.current?.focus());
  }, [focusEdit]);

  function finishEditing() {
    setEditing(false);
    window.requestAnimationFrame(() => editButtonRef.current?.focus());
  }

  async function markDone() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateGoal(goal.id, { status: "done" });
      celebrate("Goal complete. That is a whole chapter, not a checkbox.");
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function removeGoal() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteGoal(goal.id);
      onDeleted?.(goal.id);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <article
      className={cn(
        "glass relative flex flex-col p-5",
        isDone && "border-emerald-400/25 bg-emerald-500/[0.03]",
      )}
      style={isDone ? undefined : { borderColor: hexToRgba(accent, 0.2) }}
    >
      {editing ? (
        <EditGoalForm
          goal={goal}
          tracks={tracks}
          onCancel={finishEditing}
          onSaved={() => {
            finishEditing();
            onChanged();
          }}
        />
      ) : (
        <>
          <div className="flex items-start gap-3">
            <Ring
              progress={goal.progress}
              size={54}
              stroke={5}
              color={isDone ? "#34d399" : accent}
              label={`${goal.title}: ${goal.progress}% complete`}
            >
              <span className="font-display text-2xs font-bold tabular-nums text-white">
                {goal.progress}%
              </span>
            </Ring>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="font-display text-base font-semibold leading-snug text-white">
                  {goal.title}
                </h3>
                {isDone ? (
                  <span className="badge border border-emerald-400/30 bg-emerald-500/10 text-emerald-200">
                    done
                  </span>
                ) : null}
              </div>
              {goal.description ? (
                <p className="mt-1 line-clamp-2 text-xs text-muted">
                  {goal.description}
                </p>
              ) : null}
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-2xs text-faint">
                <span className="tabular-nums">
                  {doneMilestones}/{goal.milestones.length} milestones
                </span>
                {goal.targetDate ? (
                  <span>· target {formatShortDate(goal.targetDate)}</span>
                ) : null}
              </p>
            </div>

            {!readOnly ? (
              <div className="flex shrink-0 items-center gap-1">
                <IconButton
                  ref={editButtonRef}
                  label={`Edit ${goal.title}`}
                  onClick={() => setEditing(true)}
                >
                  <PencilIcon size={14} />
                </IconButton>
                <IconButton
                  label={`Delete ${goal.title}`}
                  tone="danger"
                  onClick={() => setConfirming(true)}
                  disabled={busy}
                >
                  <TrashIcon size={14} />
                </IconButton>
              </div>
            ) : null}
          </div>

          <MilestoneList goal={goal} readOnly={readOnly} onChanged={onChanged} />

          {error ? (
            <div className="mt-3">
              <ErrorNote message={error} onDismiss={() => setError(null)} />
            </div>
          ) : null}

          {!readOnly && !isDone ? (
            <div className="mt-4 flex justify-end border-t border-white/[0.06] pt-3">
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => void markDone()}
                disabled={busy}
              >
                <CheckIcon size={13} />
                Mark goal done
              </button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete this goal?"
        description={`"${goal.title}" and its milestones will be removed. This cannot be undone.`}
        confirmLabel="Delete goal"
        onConfirm={() => void removeGoal()}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
