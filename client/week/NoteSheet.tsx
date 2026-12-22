"use client";

import { useState } from "react";
import { api, ApiError } from "@/client/core/api";
import { deleteIfPresent, saveError, useEditor } from "@/client/core/useEditor";
import { EditorSheet } from "@/client/ui/EditorSheet";
import { Checkbox, Field, TextArea } from "@/client/ui/fields";
import type { Me, Note, NoteInput } from "@/shared/types";
import type { EditorProps } from "./useRecordEditor";

const SAVE_CONFLICT =
  "This note changed somewhere else. Your draft is still here. " +
  "Reload the current version or save your draft as a new note.";
const DELETE_CONFLICT =
  "This note changed somewhere else. Reload the current version before deleting, or keep your draft.";

const NEW: NoteInput = { title: "", body: "", pinned: false };
const inputOf = ({ title, body, pinned }: Note): NoteInput => ({ title, body, pinned });

/**
 * A shared note. Either person can edit it, so a save names the version it started from; when the other
 * person saved first, their version is shown beside the draft instead of being overwritten.
 */
export function NoteSheet({ record, missing, me, onClose, onSaved }: EditorProps<Note> & { me: Me }) {
  const [base, setBase] = useState(record);
  const [draft, setDraft] = useState(() => (record ? inputOf(record) : NEW));
  const [conflict, setConflict] = useState<Note | null>(null);
  const editor = useEditor(missing);
  const set = (patch: Partial<NoteInput>) => setDraft((current) => ({ ...current, ...patch }));

  const run = (change: () => Promise<unknown>, conflictText: string) =>
    void editor.attempt(
      async () => {
        await change();
        await onSaved();
        onClose();
      },
      (error) => {
        if (!(error instanceof ApiError && error.code === "conflict")) return saveError(error);
        setConflict(error.note ?? null);
        return conflictText;
      },
    );

  const content = { ...draft, title: draft.title.trim() };
  // A copy beside the original is not pinned as well; one replacing a deleted note keeps its pin.
  const saveAsNew = () =>
    run(() => api.createNote(editor.gone ? content : { ...content, pinned: false }), "");

  function loadCurrent(note: Note) {
    setBase(note);
    setDraft(inputOf(note));
    setConflict(null);
    editor.setError(null);
  }

  return (
    <EditorSheet
      title={record ? "Note" : "Add note"}
      what="note"
      editor={editor}
      canSave
      onSave={() =>
        run(
          () => (base ? api.updateNote(base.id, base.version, content) : api.createNote(content)),
          SAVE_CONFLICT,
        )
      }
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      removal={
        base
          ? {
              description: "This removes the note for both people.",
              run: () =>
                run(() => deleteIfPresent(() => api.deleteNote(base.id, base.version)), DELETE_CONFLICT),
            }
          : undefined
      }
      actions={
        conflict ? (
          <button type="button" className="btn-ghost" disabled={editor.busy} onClick={saveAsNew}>
            Save as new note
          </button>
        ) : null
      }
    >
      <Field label="Title" value={draft.title} onChange={(title) => set({ title })} maxLength={120} />
      <TextArea
        label="Body"
        className="min-h-[180px]"
        value={draft.body}
        onChange={(body) => set({ body })}
        maxLength={20000}
      />
      <Checkbox label="Pin note" checked={draft.pinned} onChange={(pinned) => set({ pinned })} />
      {conflict ? (
        <div className="space-y-2 rounded-action border border-rule p-3">
          <p className="font-semibold text-ink">Current version</p>
          <p className="meta">
            Updated by {conflict.updatedBy === me.id ? "you" : me.partner.nickname}
            {conflict.pinned ? " · pinned" : ""}
          </p>
          <p className="font-semibold text-ink">{conflict.title || "Untitled note"}</p>
          <p className="whitespace-pre-wrap text-[0.875rem] text-ink">{conflict.body || "(empty)"}</p>
          <button type="button" className="btn-link" onClick={() => loadCurrent(conflict)}>
            Reload current version
          </button>
        </div>
      ) : null}
    </EditorSheet>
  );
}
