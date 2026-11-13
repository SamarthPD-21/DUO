"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Track } from "@/lib/types";
import { SparklesIcon } from "@/components/icons";
import { ErrorNote, TrackSelect } from "@/components/ui";

export function AddGoalForm({
  tracks,
  onCreated,
}: {
  tracks: Track[];
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [trackId, setTrackId] = useState<number | null>(null);
  const [targetDate, setTargetDate] = useState("");
  const add = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || add.pending) return;

    await add.run(async () => {
      await api.createGoal({
        title: trimmed,
        description,
        trackId,
        targetDate: targetDate || null,
      });
      setTitle("");
      setDescription("");
      setTrackId(null);
      setTargetDate("");
      onCreated();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="new-goal-title" className="field-label">
            Title
          </label>
          <input
            id="new-goal-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Kaggle Master"
            maxLength={160}
            className="field"
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="new-goal-track" className="field-label">
            Track
          </label>
          <TrackSelect
            id="new-goal-track"
            value={trackId}
            onChange={setTrackId}
            tracks={tracks}
            label="Goal track"
          />
        </div>
      </div>

      <div>
        <label htmlFor="new-goal-desc" className="field-label">
          Why it matters
        </label>
        <textarea
          id="new-goal-desc"
          rows={2}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="The reason you will keep going when it gets boring."
          className="field resize-y"
        />
      </div>

      <div className="max-w-[12rem]">
        <label htmlFor="new-goal-date" className="field-label">
          Target date
        </label>
        <input
          id="new-goal-date"
          type="date"
          value={targetDate}
          onChange={(event) => setTargetDate(event.target.value)}
          className="field"
        />
      </div>

      {add.error ? <ErrorNote message={add.error} onDismiss={add.reset} /> : null}

      <button
        type="submit"
        className="btn-primary"
        disabled={add.pending || title.trim().length === 0}
      >
        <SparklesIcon size={15} />
        {add.pending ? "Adding…" : "Add goal"}
      </button>
    </form>
  );
}
