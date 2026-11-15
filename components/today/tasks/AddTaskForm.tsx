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
    <form onSubmit={handleSubmit} className="mb-4 space-y-2">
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
          <span className="hidden sm:inline">Add</span>
        </button>
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-2">
        <TrackSelect value={trackId} onChange={setTrackId} tracks={tracks} label="Track" className="min-w-0 py-2 text-xs" />
        <label className="relative">
          <span className="sr-only">Estimated minutes</span>
          <input
            type="number"
            min={5}
            max={600}
            step={5}
            value={estMinutes}
            onChange={(event) => setEstMinutes(event.target.value)}
            aria-label="Estimated minutes"
            className="field tabular w-[5.5rem] py-2 pr-9 text-xs"
          />
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-faint">
            min
          </span>
        </label>
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          aria-label="Priority"
          className="field w-[6.5rem] py-2 text-xs"
        >
          <option value="1">Must do</option>
          <option value="2">Should</option>
          <option value="3">Could</option>
        </select>
      </div>
      {add.error ? <ErrorNote message={add.error} onDismiss={add.reset} /> : null}
    </form>
  );
}
