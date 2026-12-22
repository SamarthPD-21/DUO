"use client";

import { useState } from "react";
import { api, ApiError } from "@/client/core/api";
import { changedFields } from "@/client/core/changedFields";
import { useEditor } from "@/client/core/useEditor";
import { unlinkTimerTask } from "@/client/timer/focusTimer";
import { Checkbox, Field, FieldPair, Select, TrackSelect } from "@/client/ui/fields";
import { EditorSheet } from "@/client/ui/EditorSheet";
import type { Task, TaskInput } from "@/shared/types";
import { em } from "./flags";

const PRIORITIES: [TaskInput["priority"], string][] = [
  [1, "High"],
  [2, "Normal"],
  [3, "Low"],
];

const inputOf = ({ title, trackId, estMinutes, priority, pinned, date }: Task): TaskInput => ({
  title,
  trackId,
  estMinutes,
  priority,
  pinned,
  date,
});

const minutesFrom = (text: string) => Math.max(1, Math.min(1440, Math.round(Number(text)) || 25));

/** Mounted per task. The draft is seeded once, so refreshes never replace typed values. */
export function TaskEditSheet({
  task,
  tracks,
  canComplete,
  onClose,
  onSaved,
}: {
  task: Task;
  tracks: { id: number; name: string }[];
  canComplete: boolean;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [opened] = useState(() => inputOf(task));
  const [draft, setDraft] = useState(opened);
  const [minutes, setMinutes] = useState(String(opened.estMinutes));
  const editor = useEditor();
  const set = (patch: Partial<TaskInput>) => setDraft((current) => ({ ...current, ...patch }));

  const run = (change: () => Promise<unknown>) =>
    void editor.attempt(
      async () => {
        await change();
        await onSaved();
        onClose();
      },
      (error) =>
        error instanceof ApiError && error.code === "conflict" && error.field === "pinned"
          ? "You can pin up to three tasks for that day. Unpin one first."
          : em(error),
    );

  function save() {
    const next = { ...draft, title: draft.title.trim(), estMinutes: minutesFrom(minutes) };
    const patch = changedFields(opened, next);
    if (Object.keys(patch).length === 0) onClose();
    else run(() => api.updateTask(task.id, patch));
  }

  const saveAsNew = () =>
    run(() => api.createTask({ ...draft, title: draft.title.trim(), estMinutes: minutesFrom(minutes) }));

  return (
    <EditorSheet
      title="Task details"
      what="task"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      saveLabel="Save changes"
      onSave={save}
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      onDiscard={() => {
        void onSaved();
        onClose();
      }}
      removal={{
        description: "This removes the task from your list.",
        run: () =>
          run(async () => {
            await api.deleteTask(task.id);
            unlinkTimerTask(task.id);
          }),
      }}
    >
      <Field
        label="Title"
        value={draft.title}
        onChange={(title) => set({ title })}
        required
        maxLength={200}
      />
      <TrackSelect tracks={tracks} value={draft.trackId} onChange={(trackId) => set({ trackId })} />
      <FieldPair>
        <Field
          label="Estimate (minutes)"
          type="number"
          min={1}
          max={1440}
          value={minutes}
          onChange={setMinutes}
        />
        <Select
          label="Priority"
          value={draft.priority}
          options={PRIORITIES}
          onChange={(priority) => set({ priority })}
        />
      </FieldPair>
      <Checkbox label="Pin as first" checked={draft.pinned} onChange={(pinned) => set({ pinned })} />
      <Field label="Date" type="date" value={draft.date} onChange={(date) => set({ date })} required />
      {canComplete ? null : (
        <p className="meta">Future tasks can be planned now and completed on that day.</p>
      )}
    </EditorSheet>
  );
}
