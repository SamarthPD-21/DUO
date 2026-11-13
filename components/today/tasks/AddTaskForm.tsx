"use client";

import type { Ref } from "react";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Track } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { ErrorNote, TrackSelect } from "@/components/ui";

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
  const [trackId, setTrackId] = useState<number | null>(null);
  const [estMinutes, setEstMinutes] = useState("25");
  const [priority, setPriority] = useState("2");
  const add = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || add.pending) return;

    await add.run(async () => {
      await api.createTask({
        date,
        title: trimmed,
        trackId,
        estMinutes: Number(estMinutes) > 0 ? Number(estMinutes) : 25,
        priority: (Number(priority) as 1 | 2 | 3) ?? 2,
      });
      setTitle("");
      onAdded();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4">
      <div className="flex flex-wrap gap-2">
        <input
          ref={titleInputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs doing?"
          aria-label="Task title"
          maxLength={200}
          data-testid="add-task-title"
          className="field min-w-0 flex-1 basis-44"
        />
        <TrackSelect
          value={trackId}
          onChange={setTrackId}
          tracks={tracks}
          label="Track"
          className="w-[8.5rem]"
        />
        <input
          type="number"
          min={5}
          max={600}
          step={5}
          value={estMinutes}
          onChange={(event) => setEstMinutes(event.target.value)}
          aria-label="Estimated minutes"
          className="field w-20"
        />
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          aria-label="Priority"
          className="field w-[4.6rem]"
        >
          <option value="1">P1</option>
          <option value="2">P2</option>
          <option value="3">P3</option>
        </select>
        <button
          type="submit"
          className="btn-primary px-3.5 py-2.5"
          disabled={add.pending || title.trim().length === 0}
          aria-label="Add task"
          data-testid="add-task-submit"
        >
          <PlusIcon size={16} />
          Add
        </button>
      </div>
      {add.error ? (
        <div className="mt-2">
          <ErrorNote message={add.error} onDismiss={add.reset} />
        </div>
      ) : null}
    </form>
  );
}
