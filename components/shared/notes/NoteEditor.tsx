"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { MEMBERS } from "@/lib/client/theme";
import type { Note } from "@/lib/types";
import { PinIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";

function conflictNote(error: unknown): Note | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body;
  if (typeof body !== "object" || body === null || !("note" in body)) return null;
  const note = (body as { note: unknown }).note;
  if (typeof note !== "object" || note === null || !("version" in note) || !("body" in note)) return null;
  return note as Note;
}

/**
 * Edits one note (or drafts a new one). Saves carry the version the editor started from, so an
 * edit made on the other phone in the meantime is surfaced instead of silently overwritten.
 */
export function NoteEditor({
  note,
  onSaved,
  onDelete,
  onDirtyChange,
}: {
  note: Note | null;
  onSaved: (saved: Note) => void;
  onDelete?: () => void;
  /** Reports whether there are unsaved edits, so closing can ask first. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const uid = useId();
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [version, setVersion] = useState(note?.version ?? 0);
  const [conflict, setConflict] = useState<Note | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty =
    title !== (note?.title ?? "") || body !== (note?.body ?? "") || pinned !== (note?.pinned ?? false);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  async function save(baseVersion = version) {
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Give the note a title.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = note
        ? await api.updateNote(note.id, baseVersion, { title: trimmed, body, pinned })
        : await api.createNote({ title: trimmed, body, pinned });
      setConflict(null);
      onSaved(saved);
    } catch (caught) {
      const latest = conflictNote(caught);
      if (latest) setConflict(latest);
      else setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  function loadTheirs(latest: Note) {
    setTitle(latest.title);
    setBody(latest.body);
    setPinned(latest.pinned);
    setVersion(latest.version);
    setConflict(null);
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div>
        <label htmlFor={`${uid}-title`} className="field-label">Title</label>
        <input
          id={`${uid}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          placeholder="e.g. DBMS unit 3"
          className="field"
          data-testid="note-title"
        />
      </div>
      <div>
        <label htmlFor={`${uid}-body`} className="field-label">Note</label>
        <textarea
          id={`${uid}-body`}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={20_000}
          rows={10}
          placeholder="Write it down once, for both of you."
          className="field min-h-48 resize-y leading-relaxed"
          data-testid="note-body"
        />
      </div>

      <button
        type="button"
        aria-pressed={pinned}
        onClick={() => setPinned((value) => !value)}
        className={pinned ? "chip chip-active" : "chip"}
      >
        <PinIcon size={14} />
        {pinned ? "Pinned to the top" : "Pin to the top"}
      </button>

      {conflict ? (
        <div role="alert" className="rounded-xl border border-samu/40 bg-samu/10 p-3.5 text-sm text-chalk">
          <p>
            {MEMBERS[conflict.updatedBy].nickname} changed this note while you were editing.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => loadTheirs(conflict)}>
              Load their version
            </button>
            <button
              type="button"
              className="btn-ghost min-h-9 text-xs"
              disabled={saving}
              onClick={() => {
                setVersion(conflict.version);
                void save(conflict.version);
              }}
            >
              Keep mine
            </button>
          </div>
        </div>
      ) : null}

      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {onDelete ? (
          <button type="button" className="btn-ghost text-danger hover:text-danger" onClick={onDelete}>
            Delete note
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="btn-primary" disabled={saving} data-testid="note-save">
          {saving ? "Saving…" : note ? "Save" : "Add note"}
        </button>
      </div>
    </form>
  );
}
