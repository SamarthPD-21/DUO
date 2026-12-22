"use client";

import { useState } from "react";
import type { Goal, GoalInput, Milestone } from "@/shared/types";
import { api } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { changedFields } from "@/client/core/changedFields";
import { deleteIfPresent, SAVE_FAILED, trimmed, useEditor } from "./editor";
import { GoalMilestones } from "./GoalMilestones";

const goalFields = (g: Goal): GoalInput => ({
  title: g.title,
  description: g.description,
  trackId: g.trackId,
  targetDate: g.targetDate,
  status: g.status,
});

const clean = (g: GoalInput): GoalInput => ({
  ...g,
  title: g.title.trim(),
  description: g.description.trim(),
});

export function GoalSheet({
  open,
  onClose,
  initial,
  live,
  missing = false,
  tracks,
  readOnly = false,
  paired = false,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial: Goal | null;
  live: Goal | null;
  missing?: boolean;
  tracks: { id: number; name: string }[];
  readOnly?: boolean;
  /** Completing this goal's last step would complete both featured goals. */
  paired?: boolean;
  onSaved: () => Promise<void>;
}) {
  // The goal as this editor last saw it; only fields that differ from it are sent.
  const [base, setBase] = useState<GoalInput | null>(initial ? goalFields(initial) : null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [trackId, setTrackId] = useState(initial?.trackId ? String(initial.trackId) : "");
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [status, setStatus] = useState<GoalInput["status"]>(initial?.status ?? "active");
  const [confirm, setConfirm] = useState(false);
  const [stepToDelete, setStepToDelete] = useState<Milestone | null>(null);
  const ed = useEditor();
  const gone = Boolean(initial) && (missing || ed.gone);
  const steps = live?.milestones ?? initial?.milestones ?? [];

  const fields = (): GoalInput => ({
    title,
    description,
    trackId: trackId ? Number(trackId) : null,
    targetDate: targetDate || null,
    status,
  });
  const saveAsNew = () =>
    ed.attempt(async () => {
      await api.createGoal(clean(fields()));
      await onSaved();
      onClose();
    });
  // A milestone (or its goal) removed elsewhere just refreshes; a deleted goal then shows the notice above.
  const stepAction = (fn: () => Promise<unknown>) => {
    void ed.attempt(
      async () => {
        await deleteIfPresent(fn);
        await onSaved();
      },
      () => SAVE_FAILED,
    );
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || gone) return;
    await ed.attempt(async () => {
      if (initial && base) {
        const patch = trimmed<GoalInput>(changedFields(base, fields()), ["title", "description"]);
        if (Object.keys(patch).length > 0) setBase(goalFields(await api.updateGoal(initial.id, patch)));
        await onSaved();
      } else {
        await api.createGoal(clean(fields()));
        await onSaved();
        onClose();
      }
    });
  }

  function removeGoal() {
    if (!initial) return;
    setConfirm(false);
    void ed.attempt(async () => {
      await deleteIfPresent(() => api.deleteGoal(initial.id));
      await onSaved();
      onClose();
    });
  }

  function removeStep() {
    const m = stepToDelete;
    setStepToDelete(null);
    if (!m) return;
    void ed.attempt(
      async () => {
        await deleteIfPresent(() => api.deleteMilestone(m.id));
        await onSaved();
      },
      () => "Couldn’t delete milestone. Try again.",
    );
  }

  return (
    <Sheet open={open} title={initial ? "Goal" : "Add goal"} onClose={onClose} busy={ed.busy}>
      <div className="space-y-3">
        <form className="space-y-3" onSubmit={submit}>
          {gone ? (
            <GoneNotice
              what="goal"
              busy={ed.busy}
              canSave={!readOnly}
              onSaveAsNew={() => void saveAsNew()}
              onDiscard={onClose}
            />
          ) : null}
          <div>
            <label className="field-label" htmlFor="g-title">
              Title
            </label>
            <input
              id="g-title"
              className="field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={200}
              disabled={readOnly}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="g-desc">
              Description
            </label>
            <textarea
              id="g-desc"
              className="field min-h-[72px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              disabled={readOnly}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="g-track">
                Track
              </label>
              <select
                id="g-track"
                className="field"
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                disabled={readOnly}
              >
                <option value="">No track</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="g-date">
                Target date
              </label>
              <input
                id="g-date"
                type="date"
                className="field"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                disabled={readOnly}
              />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="g-status">
              Status
            </label>
            <select
              id="g-status"
              className="field"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalInput["status"])}
              disabled={readOnly}
            >
              <option value="active">Active</option>
              <option value="done">Done</option>
            </select>
          </div>
          {ed.err ? (
            <p role="alert" className="error-text">
              {ed.err}
            </p>
          ) : null}
          {!gone ? (
            <div className="sheet-actions">
              {!readOnly ? (
                <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>
                  {ed.busy ? "Saving…" : "Save"}
                </button>
              ) : (
                <p className="meta">You can view this goal, but only the owner can change it.</p>
              )}
              {initial && !readOnly ? (
                <button
                  type="button"
                  className="btn-ghost !border-clay !text-clay"
                  disabled={ed.busy}
                  onClick={() => setConfirm(true)}
                >
                  Delete
                </button>
              ) : null}
            </div>
          ) : null}
        </form>
        {initial && !gone ? (
          <GoalMilestones
            goalId={initial.id}
            steps={steps}
            readOnly={readOnly}
            busy={ed.busy}
            paired={paired}
            run={stepAction}
            onDelete={setStepToDelete}
          />
        ) : null}
      </div>
      <ConfirmDialog
        open={confirm}
        title="Delete this goal?"
        description="This also deletes its milestones."
        confirmLabel="Delete goal"
        onCancel={() => setConfirm(false)}
        onConfirm={removeGoal}
      />
      <ConfirmDialog
        open={stepToDelete !== null}
        title="Delete this milestone?"
        description={stepToDelete ? `This removes “${stepToDelete.title}” from the goal.` : ""}
        confirmLabel="Delete milestone"
        onCancel={() => setStepToDelete(null)}
        onConfirm={removeStep}
      />
    </Sheet>
  );
}
