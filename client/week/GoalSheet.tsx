"use client";

import { useState } from "react";
import { api } from "@/client/core/api";
import { changedFields, trimmed } from "@/client/core/changedFields";
import { deleteIfPresent, SAVE_FAILED, useEditor } from "@/client/core/useEditor";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { EditorSheet } from "@/client/ui/EditorSheet";
import { Field, FieldPair, Select, TextArea, TrackSelect } from "@/client/ui/fields";
import type { Goal, GoalInput, Milestone, Track, UserId } from "@/shared/types";
import { GoalMilestones } from "./GoalMilestones";
import { GOAL_STATUSES } from "./options";
import type { EditorProps } from "./useRecordEditor";

const NEW: GoalInput = { title: "", description: "", trackId: null, targetDate: null, status: "active" };
const TEXT: (keyof GoalInput)[] = ["title", "description"];

const inputOf = ({ title, description, trackId, targetDate, status }: Goal): GoalInput => ({
  title,
  description,
  trackId,
  targetDate,
  status,
});

/** A goal and its milestones. Saving keeps the sheet open, since milestones are usually worked on next. */
export function GoalSheet({
  record,
  live,
  missing,
  meId,
  tracks,
  paired,
  onClose,
  onSaved,
}: EditorProps<Goal> & {
  /** The goal as it is now, whose milestones may have changed since opening. */
  live: Goal | null;
  meId: UserId;
  tracks: Track[];
  /** Finishing this goal's last step would finish both people's featured goals. */
  paired: boolean;
}) {
  const [saved, setSaved] = useState(() => (record ? inputOf(record) : NEW));
  const [draft, setDraft] = useState(saved);
  const [stepToDelete, setStepToDelete] = useState<Milestone | null>(null);
  const editor = useEditor(missing);
  const readOnly = record !== null && record.userId !== meId;
  const set = (patch: Partial<GoalInput>) => setDraft((current) => ({ ...current, ...patch }));

  const create = () =>
    void editor.attempt(async () => {
      await api.createGoal(trimmed(draft, TEXT));
      await onSaved();
      onClose();
    });

  const save = (goal: Goal) =>
    void editor.attempt(async () => {
      const patch = trimmed(changedFields(saved, draft) as GoalInput, TEXT);
      if (Object.keys(patch).length > 0) setSaved(inputOf(await api.updateGoal(goal.id, patch)));
      await onSaved();
    });

  const remove = (goal: Goal) =>
    void editor.attempt(async () => {
      await deleteIfPresent(() => api.deleteGoal(goal.id));
      await onSaved();
      onClose();
    });

  /** A milestone already removed elsewhere just refreshes. */
  const changeStep = (change: () => Promise<unknown>, failure = SAVE_FAILED) =>
    void editor.attempt(
      async () => {
        await deleteIfPresent(change);
        await onSaved();
      },
      () => failure,
    );

  return (
    <EditorSheet
      title={record ? "Goal" : "Add goal"}
      what="goal"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      readOnly={readOnly}
      onSave={() => (record ? save(record) : create())}
      onSaveAsNew={create}
      onClose={onClose}
      removal={
        record && !readOnly
          ? { description: "This also deletes its milestones.", run: () => remove(record) }
          : undefined
      }
      footer={
        record ? (
          <>
            <GoalMilestones
              goalId={record.id}
              steps={(live ?? record).milestones}
              readOnly={readOnly}
              busy={editor.busy}
              paired={paired}
              run={changeStep}
              onDelete={setStepToDelete}
            />
            <ConfirmDialog
              open={stepToDelete !== null}
              title="Delete this milestone?"
              description={stepToDelete ? `This removes “${stepToDelete.title}” from the goal.` : ""}
              confirmLabel="Delete milestone"
              onCancel={() => setStepToDelete(null)}
              onConfirm={() => {
                const step = stepToDelete;
                setStepToDelete(null);
                if (step) {
                  changeStep(() => api.deleteMilestone(step.id), "Couldn’t delete milestone. Try again.");
                }
              }}
            />
          </>
        ) : null
      }
    >
      <Field
        label="Title"
        value={draft.title}
        onChange={(title) => set({ title })}
        required
        maxLength={200}
        disabled={readOnly}
      />
      <TextArea
        label="Description"
        value={draft.description}
        onChange={(description) => set({ description })}
        maxLength={2000}
        disabled={readOnly}
      />
      <FieldPair>
        <TrackSelect
          tracks={tracks}
          value={draft.trackId}
          onChange={(trackId) => set({ trackId })}
          disabled={readOnly}
        />
        <Field
          label="Target date"
          type="date"
          value={draft.targetDate ?? ""}
          onChange={(date) => set({ targetDate: date || null })}
          disabled={readOnly}
        />
      </FieldPair>
      <Select
        label="Status"
        value={draft.status}
        options={GOAL_STATUSES}
        onChange={(status) => set({ status })}
        disabled={readOnly}
      />
    </EditorSheet>
  );
}
