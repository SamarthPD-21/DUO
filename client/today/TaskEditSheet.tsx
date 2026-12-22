"use client";

import { useState } from "react";
import type { Task, TaskInput } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import { unlinkTimerTask } from "@/client/timer/focusTimer";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { changedFields } from "@/client/core/changedFields";
import { em } from "./flags";

type Track = { id: number; name: string };
type Editable = Pick<TaskInput, "title" | "trackId" | "estMinutes" | "priority" | "pinned" | "date">;

function editable(t: Task): Editable {
  return {
    title: t.title,
    trackId: t.trackId,
    estMinutes: t.estMinutes,
    priority: t.priority,
    pinned: t.pinned,
    date: t.date,
  };
}

/** Mounted per task id. The draft is seeded once, so refreshes never replace typed values. */
export function TaskEditSheet({
  task,
  tracks,
  canComplete,
  onClose,
  onSaved,
}: {
  task: Task | null;
  tracks: Track[];
  canComplete: boolean;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  // A save or delete in flight keeps the sheet open until its answer arrives.
  const [busy, setBusy] = useState(false);
  if (!task) return null;
  return (
    <Sheet open title="Task details" onClose={onClose} busy={busy}>
      <TaskForm
        key={task.id}
        task={task}
        tracks={tracks}
        canComplete={canComplete}
        onClose={onClose}
        onSaved={onSaved}
        busy={busy}
        setBusy={setBusy}
      />
    </Sheet>
  );
}

function TaskForm({
  task,
  tracks,
  canComplete,
  onClose,
  onSaved,
  busy,
  setBusy,
}: {
  task: Task;
  tracks: Track[];
  canComplete: boolean;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const [opened] = useState(() => editable(task));
  const [title, setTitle] = useState(task.title);
  const [trackId, setTrackId] = useState(task.trackId ? String(task.trackId) : "");
  const [est, setEst] = useState(String(task.estMinutes));
  const [priority, setPriority] = useState(String(task.priority));
  const [pinned, setPinned] = useState(task.pinned);
  const [date, setDate] = useState(task.date);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const draft: Editable = {
      title: title.trim(),
      trackId: trackId ? Number(trackId) : null,
      estMinutes: Math.max(1, Math.min(1440, Math.round(Number(est)) || 25)),
      priority: priority === "1" ? 1 : priority === "3" ? 3 : 2,
      pinned,
      date,
    };
    const patch = changedFields(opened, draft);
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await api.updateTask(task.id, patch);
      await onSaved();
      setBusy(false);
      onClose();
    } catch (e2) {
      setBusy(false);
      if (e2 instanceof ApiError && e2.code === "conflict" && e2.field === "pinned") {
        setErr("You can pin up to three tasks for that day. Unpin one first.");
      } else {
        setErr(em(e2));
      }
    }
  }

  async function remove() {
    setConfirm(false);
    setBusy(true);
    try {
      await api.deleteTask(task.id);
      unlinkTimerTask(task.id);
      await onSaved();
      setBusy(false);
      onClose();
    } catch (e2) {
      setBusy(false);
      setErr(em(e2));
    }
  }

  return (
    <>
      <form className="space-y-3" onSubmit={submit}>
        <div>
          <label className="field-label" htmlFor="et-title">
            Title
          </label>
          <input
            id="et-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="et-track">
            Track
          </label>
          <select
            id="et-track"
            className="field"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
          >
            <option value="">No track</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="et-est">
              Estimate (minutes)
            </label>
            <input
              id="et-est"
              type="number"
              min={1}
              max={1440}
              className="field"
              value={est}
              onChange={(e) => setEst(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="et-pri">
              Priority
            </label>
            <select
              id="et-pri"
              className="field"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="1">High</option>
              <option value="2">Normal</option>
              <option value="3">Low</option>
            </select>
          </div>
        </div>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
            className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
          />
          <span className="text-[1rem] text-ink">Pin as first</span>
        </label>
        <div>
          <label className="field-label" htmlFor="et-date">
            Date
          </label>
          <input
            id="et-date"
            type="date"
            className="field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        {!canComplete ? (
          <p className="meta">Future tasks can be planned now and completed on that day.</p>
        ) : null}
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        <div className="sheet-actions">
          <button className="btn-primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? "Saving…" : "Save changes"}
          </button>
          <button className="btn-ghost" type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-ghost ml-auto !border-clay !text-clay"
            type="button"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            Delete
          </button>
        </div>
      </form>
      <ConfirmDialog
        open={confirm}
        title="Delete this task?"
        description="This removes the task from your list."
        confirmLabel="Delete task"
        onConfirm={() => void remove()}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
