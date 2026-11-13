"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Goal, Track } from "@/lib/types";
import { ErrorNote, TrackSelect } from "@/components/ui";

export function EditGoalForm({
  goal,
  tracks,
  onCancel,
  onSaved,
}: {
  goal: Goal;
  tracks: Track[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(goal.title);
  const [description, setDescription] = useState(goal.description);
  const [trackId, setTrackId] = useState<number | null>(goal.trackId);
  const [target, setTarget] = useState(goal.targetDate ?? "");
  const save = useAsyncAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || save.pending) return;

    await save.run(async () => {
      await api.updateGoal(goal.id, {
        title: title.trim(),
        description,
        trackId,
        targetDate: target || null,
      });
      onSaved();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor={`goal-title-${goal.id}`} className="field-label">
          Goal title
        </label>
        <input
          id={`goal-title-${goal.id}`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="field"
          maxLength={160}
          autoFocus
        />
      </div>
      <div>
        <label htmlFor={`goal-desc-${goal.id}`} className="field-label">
          Why it matters
        </label>
        <textarea
          id={`goal-desc-${goal.id}`}
          rows={2}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="field resize-y"
        />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor={`goal-track-${goal.id}`} className="field-label">
            Track
          </label>
          <TrackSelect
            id={`goal-track-${goal.id}`}
            value={trackId}
            onChange={setTrackId}
            tracks={tracks}
            label="Goal track"
          />
        </div>
        <div>
          <label htmlFor={`goal-date-${goal.id}`} className="field-label">
            Target date
          </label>
          <input
            id={`goal-date-${goal.id}`}
            type="date"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="field"
          />
        </div>
      </div>
      {save.error ? <ErrorNote message={save.error} onDismiss={save.reset} /> : null}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={save.pending}>
          Save changes
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={onCancel}
          disabled={save.pending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
