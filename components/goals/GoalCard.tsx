"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { TEAM_COLOR } from "@/lib/client/theme";
import type { Goal, Track } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { CheckIcon, PencilIcon, TrashIcon } from "@/components/icons";
import { ConfirmDialog, ErrorNote, IconButton } from "@/components/ui";
import { BrickWall } from "@/components/ui/BrickWall";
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
      className="flex min-w-0 flex-col border-t-2 pt-4"
      style={{ borderColor: isDone ? TEAM_COLOR : accent }}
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
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg leading-snug font-semibold text-chalk">
                {goal.title}
                {isDone ? <span className="ml-2 align-middle text-sm font-medium text-team-text">Done</span> : null}
              </h3>
              {goal.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-muted">{goal.description}</p>
              ) : null}
            </div>

            {!readOnly ? (
              <div className="-mr-2 flex shrink-0 items-center">
                <IconButton ref={editButtonRef} label={`Edit ${goal.title}`} onClick={() => setEditing(true)}>
                  <PencilIcon size={15} />
                </IconButton>
                <IconButton label={`Delete ${goal.title}`} tone="danger" onClick={() => setConfirming(true)} disabled={busy}>
                  <TrashIcon size={15} />
                </IconButton>
              </div>
            ) : null}
          </div>

          <div className="mt-3">
            <BrickWall
              done={goal.milestones.length > 0 ? doneMilestones : isDone ? 1 : 0}
              total={goal.milestones.length > 0 ? goal.milestones.length : isDone ? 1 : 0}
              color={isDone ? TEAM_COLOR : accent}
              size="sm"
            />
            <p className="tabular mt-1.5 flex flex-wrap gap-x-3 text-xs text-faint">
              <span>{goal.progress}% complete</span>
              <span>{doneMilestones} of {goal.milestones.length} milestones</span>
              {goal.targetDate ? <span>Target {formatShortDate(goal.targetDate)}</span> : null}
            </p>
          </div>

          <MilestoneList goal={goal} accent={isDone ? TEAM_COLOR : accent} readOnly={readOnly} onChanged={onChanged} />

          {error ? (
            <div className="mt-3">
              <ErrorNote message={error} onDismiss={() => setError(null)} />
            </div>
          ) : null}

          {!readOnly && !isDone ? (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                className="btn-ghost text-xs"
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
