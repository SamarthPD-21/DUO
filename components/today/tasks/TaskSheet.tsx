"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Task, Track } from "@/lib/types";
import { TrashIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { detailsPayload, TaskFields, type TaskDetails } from "./TaskFields";

function detailsOf(task: Task): TaskDetails {
  return {
    trackId: task.trackId,
    estMinutes: String(task.estMinutes),
    priority: String(task.priority) as TaskDetails["priority"],
  };
}

function TaskEditor({
  task,
  tracks,
  onSaved,
  onDelete,
}: {
  task: Task;
  tracks: Track[];
  onSaved: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [details, setDetails] = useState(() => detailsOf(task));
  const save = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || save.pending) return;
    await save.run(async () => {
      onSaved(await api.updateTask(task.id, { title: trimmed, ...detailsPayload(details) }));
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="edit-task-title" className="field-label">Task</label>
        <input
          id="edit-task-title"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          className="field"
        />
      </div>
      <TaskFields idPrefix="edit-task" tracks={tracks} value={details} onChange={setDetails} />
      {save.error ? <ErrorNote message={save.error} onDismiss={save.reset} /> : null}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          className="btn-ghost text-danger"
          aria-label={`Delete "${task.title}"`}
          onClick={() => onDelete(task)}
        >
          <TrashIcon size={15} />
          Delete
        </button>
        <button type="submit" className="btn-primary" disabled={save.pending || title.trim().length === 0}>
          {save.pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

/** Edit a task's details or delete it. Deleting closes the sheet and offers Undo. */
export function TaskSheet({
  task,
  tracks,
  onClose,
  onSaved,
  onDelete,
}: {
  task: Task | null;
  tracks: Track[];
  onClose: () => void;
  onSaved: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  return (
    <Sheet open={task !== null} title="Edit task" onClose={onClose}>
      {task ? <TaskEditor key={task.id} task={task} tracks={tracks} onSaved={onSaved} onDelete={onDelete} /> : null}
    </Sheet>
  );
}
