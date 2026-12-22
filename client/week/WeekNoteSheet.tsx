"use client";

import { useState } from "react";
import type { Note, NoteInput } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { saveError } from "./editor";

const SAVE_CONFLICT =
  "This note changed somewhere else. Your draft is still here. " +
  "Reload the current version or save your draft as a new note.";
const DELETE_CONFLICT =
  "This note changed somewhere else. " + "Reload the current version before deleting, or keep your draft.";

export function NoteSheet({
  open,
  onClose,
  initial,
  missing = false,
  meId,
  partnerName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial: Note | null;
  /** The note being edited is no longer in the shared list (deleted on another device). */
  missing?: boolean;
  meId: string;
  partnerName: string;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [conflict, setConflict] = useState<Note | null>(null);
  const [current, setCurrent] = useState<Note | null>(initial);
  const [deleted, setDeleted] = useState(false);
  const gone = current !== null && (missing || deleted);

  async function saveAsNew() {
    setBusy(true);
    setErr(null);
    try {
      await api.createNote({ title: title.trim(), body, pinned: gone ? pinned : false });
      await onSaved();
      onClose();
    } catch {
      setErr("Couldn’t save new note.");
    } finally {
      setBusy(false);
    }
  }

  function loadCurrent(n: Note) {
    setTitle(n.title);
    setBody(n.body);
    setPinned(n.pinned);
    setConflict(null);
    setCurrent(n);
    setErr(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (gone || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const payload: NoteInput = { title: title.trim(), body, pinned };
      if (current) await api.updateNote(current.id, current.version, payload);
      else await api.createNote(payload);
      await onSaved();
      onClose();
    } catch (e2) {
      if (e2 instanceof ApiError && e2.code === "conflict") {
        setConflict(e2.note ?? null);
        setErr(SAVE_CONFLICT);
      } else if (e2 instanceof ApiError && e2.code === "missing") {
        setDeleted(true);
      } else {
        setErr(saveError(e2));
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!current) return;
    setConfirm(false);
    setBusy(true);
    try {
      await api.deleteNote(current.id, current.version);
      await onSaved();
      setBusy(false);
      onClose();
    } catch (e2) {
      setBusy(false);
      if (e2 instanceof ApiError && e2.code === "conflict") {
        setConflict(e2.note ?? null);
        setErr(DELETE_CONFLICT);
      } else if (e2 instanceof ApiError && e2.code === "missing") {
        await onSaved();
        onClose();
      } else {
        setErr(saveError(e2));
      }
    }
  }

  return (
    <Sheet open={open} title={current ? "Note" : "Add note"} onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={submit}>
        {gone ? (
          <GoneNotice what="note" busy={busy} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} />
        ) : null}
        <div>
          <label className="field-label" htmlFor="n-title">
            Title
          </label>
          <input
            id="n-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="n-body">
            Body
          </label>
          <textarea
            id="n-body"
            className="field min-h-[180px]"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={20000}
          />
        </div>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
            className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
          />
          <span>Pin note</span>
        </label>
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        {conflict ? (
          <div className="space-y-2 border border-rule p-3">
            <p className="text-[0.9375rem] font-semibold text-ink">Current version</p>
            <p className="meta">
              Updated by {conflict.updatedBy === meId ? "you" : partnerName}
              {conflict.pinned ? " · pinned" : ""}
            </p>
            <p className="text-[0.9375rem] font-semibold text-ink">{conflict.title || "Untitled note"}</p>
            <p className="whitespace-pre-wrap text-[0.875rem] text-ink">{conflict.body || "(empty)"}</p>
            <button type="button" className="btn-link" onClick={() => loadCurrent(conflict)}>
              Reload current version
            </button>
          </div>
        ) : null}
        {!gone ? (
          <div className="sheet-actions">
            <button className="btn-primary" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
            {conflict ? (
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => void saveAsNew()}>
                Save as new note
              </button>
            ) : null}
            {current ? (
              <button
                type="button"
                className="btn-ghost !border-clay !text-clay"
                disabled={busy}
                onClick={() => setConfirm(true)}
              >
                Delete
              </button>
            ) : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog
        open={confirm}
        title="Delete this note?"
        description="This removes the note for both people."
        confirmLabel="Delete note"
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
    </Sheet>
  );
}
