"use client";

import { useState } from "react";
import type { Day } from "@/shared/types";
import { loadPending, pendingIsVolatile, savePending, type PendingFocusSave } from "./timerState";
import { sendFocusOnce } from "./sendFocus";
import { useDraftGuard } from "@/client/core/drafts";
import { notifyDataChanged } from "@/client/core/live";

/**
 * A manual entry becomes one stored payload on first submit. Until the server
 * acknowledges it, retries resend the same request id and body, so a lost
 * response can never count the same minutes twice.
 */
export function ManualFocusForm({
  day,
  onSaved,
  onBusy,
}: {
  day: Day;
  onSaved: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const owner = day.me.id;
  const tracks = day.tracks.filter((t) => t.userId === owner);
  const openTasks = day.members[owner].tasks.filter((t) => !t.done);
  // Only this person's unsaved entry is ever shown or resent.
  const [pending, setPending] = useState<PendingFocusSave | null>(() => loadPending("manual", owner));
  const [volatile, setVolatile] = useState(() => pendingIsVolatile("manual"));
  const [conflict, setConflict] = useState(false);
  const [minutes, setMinutes] = useState("25");
  const [note, setNote] = useState("");
  const [trackId, setTrackId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [busy, setBusyState] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canFocus = day.date <= day.me.today;
  useDraftGuard(note.trim().length > 0);

  function setBusy(next: boolean) {
    setBusyState(next);
    onBusy(next);
  }

  function keep(payload: PendingFocusSave | null) {
    const stored = savePending("manual", payload);
    setVolatile(payload !== null && !stored);
    setPending(payload);
  }

  function forget() {
    keep(null);
    setConflict(false);
  }

  async function send(payload: PendingFocusSave) {
    setBusy(true);
    setErr(null);
    const result = await sendFocusOnce(payload);
    setBusy(false);
    if (result.kind === "saved") {
      forget();
      setNote("");
      notifyDataChanged();
      onSaved();
    } else if (result.kind === "conflict") {
      // Something else is stored under this id: keep the entry and let the person decide.
      setConflict(true);
      setErr(
        "A different focus entry was already saved under this one. Save yours as a new entry or discard it.",
      );
    } else if (result.kind === "missing") {
      // Never recorded: safe to edit and send as a new entry.
      forget();
      setTaskId("");
      setErr("That task was deleted. Choose another task or none.");
    } else if (result.kind === "rejected") {
      forget();
      setErr("Couldn’t save focus. Check the details.");
    } else {
      setErr("Couldn’t save focus. Try again.");
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (pending) {
      if (conflict) {
        const fresh = { ...pending, requestId: crypto.randomUUID() };
        setConflict(false);
        keep(fresh);
        void send(fresh);
      } else {
        void send(pending);
      }
      return;
    }
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 1 || n > 1440) {
      setErr("Enter minutes from 1 to 1440.");
      return;
    }
    const payload: PendingFocusSave = {
      owner,
      requestId: crypto.randomUUID(),
      date: day.date,
      trackId: trackId ? Number(trackId) : null,
      taskId: taskId ? Number(taskId) : null,
      minutes: n,
      note: note.trim(),
    };
    keep(payload);
    void send(payload);
  }

  if (pending) {
    return (
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <p className="text-[0.9375rem] text-ink">
          {pending.minutes} min{pending.note ? ` · ${pending.note}` : ""} for {pending.date} is not saved yet.
        </p>
        <div className="sheet-actions">
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : conflict ? "Save as new entry" : "Try again"}
          </button>
          <button className="btn-ghost" type="button" disabled={busy} onClick={forget}>
            Discard entry
          </button>
        </div>
        {volatile ? (
          <p role="status" className="meta text-clay">
            This browser isn’t keeping this entry, so it will be lost if the page reloads.
          </p>
        ) : null}
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="manual-min">
            Minutes
          </label>
          <input
            id="manual-min"
            type="number"
            min={1}
            max={1440}
            step={1}
            className="field"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="manual-track">
            Track
          </label>
          <select
            id="manual-track"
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
      </div>
      <div>
        <label className="field-label" htmlFor="manual-task">
          Task (optional)
        </label>
        <select id="manual-task" className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          <option value="">No task</option>
          {openTasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="manual-note">
          Note (optional)
        </label>
        <input
          id="manual-note"
          className="field"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
        />
      </div>
      <div className="sheet-actions">
        <button className="btn-ghost" type="submit" disabled={busy || !canFocus}>
          Save manual focus
        </button>
      </div>
      {err ? (
        <p role="alert" className="error-text">
          {err}
        </p>
      ) : null}
    </form>
  );
}
