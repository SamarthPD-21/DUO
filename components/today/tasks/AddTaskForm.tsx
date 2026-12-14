"use client";

import type { Ref } from "react";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Track } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";
import { DEFAULT_DETAILS, detailsPayload, TaskFields, type TaskDetails } from "./TaskFields";

/** One input by default; track, minutes and priority wait behind "More". */
export function AddTaskForm({
  date,
  tracks,
  onAdded,
  titleInputRef,
}: {
  date: string;
  tracks: Track[];
  onAdded: () => void;
  titleInputRef?: Ref<HTMLInputElement>;
}) {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState<TaskDetails>(DEFAULT_DETAILS);
  const [more, setMore] = useState(false);
  const add = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || add.pending) return;

    await add.run(async () => {
      await api.createTask({ date, title: trimmed, ...detailsPayload(details) });
      setTitle("");
      onAdded();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mb-3 space-y-2">
      <div className="flex gap-2">
        <input
          ref={titleInputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task"
          aria-label="Task title"
          maxLength={200}
          data-testid="add-task-title"
          className="field min-w-0 flex-1"
        />
        <button
          type="submit"
          className="btn-primary shrink-0 px-4"
          disabled={add.pending || title.trim().length === 0}
          aria-label="Add task"
          data-testid="add-task-submit"
        >
          <PlusIcon size={16} />
        </button>
      </div>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-[0.8125rem] text-muted hover:text-chalk"
        aria-expanded={more}
        aria-controls="add-task-more"
        onClick={() => setMore((open) => !open)}
      >
        <span aria-hidden="true" className={more ? "rotate-90" : ""}>›</span>
        <span>{more ? "Less" : "Task details"}</span>
      </button>
      <div id="add-task-more" hidden={!more}>
        <TaskFields idPrefix="new-task" tracks={tracks} value={details} onChange={setDetails} />
      </div>
      {add.error ? <ErrorNote message={add.error} onDismiss={add.reset} /> : null}
    </form>
  );
}
