"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { timeAgo } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks/useApi";
import { motionTokens, springs } from "@/lib/client/motion";
import { MEMBERS } from "@/lib/client/theme";
import type { Note } from "@/lib/types";
import { PinIcon, PlusIcon } from "@/components/icons";
import { useToast } from "@/components/providers/ToastProvider";
import { ConfirmDialog, ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { NoteEditor } from "./NoteEditor";

type Editing = { mode: "new" } | { mode: "edit"; note: Note } | null;

function ordered(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

function firstLine(body: string): string {
  return body.split("\n").find((line) => line.trim().length > 0)?.trim() ?? "";
}

export function NotesPanel() {
  const reduce = useReducedMotion();
  const { showToast } = useToast();
  const notes = useApi<Note[]>("notes", () => api.listNotes());
  const [editing, setEditing] = useState<Editing>(null);
  const [confirming, setConfirming] = useState<Note | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const newNoteButton = useRef<HTMLButtonElement>(null);
  const list = ordered(notes.data ?? []);

  function saved(note: Note) {
    const isNew = editing?.mode === "new";
    notes.setData((previous) => {
      const rest = (previous ?? []).filter((item) => item.id !== note.id);
      return [...rest, note];
    });
    setDirty(false);
    setEditing(null);
    showToast(isNew ? "Note added." : "Note saved.");
  }

  async function remove(note: Note) {
    setConfirming(null);
    setError(null);
    // The row is gone, so focus moves to the one stable control nearby.
    newNoteButton.current?.focus();
    notes.setData((previous) => (previous ?? []).filter((item) => item.id !== note.id));
    try {
      await api.deleteNote(note.id);
      showToast("Note deleted.");
    } catch (caught) {
      setError(errorMessage(caught));
      notes.reload();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Class notes, links and lists you both keep coming back to.</p>
        <button
          ref={newNoteButton}
          type="button"
          className="btn-primary shrink-0"
          onClick={() => setEditing({ mode: "new" })}
          data-testid="note-add"
        >
          <PlusIcon size={16} />
          New note
        </button>
      </div>

      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}

      {notes.loading && !notes.data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((row) => <Skeleton key={row} className="h-16 w-full" />)}
        </div>
      ) : notes.error && !notes.data ? (
        <ErrorNote message={notes.error} onRetry={notes.reload} />
      ) : list.length === 0 ? (
        <p className="border-y border-line py-10 text-center text-sm text-soft">
          No notes yet. Start one for the next class or the next proposal draft.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          <AnimatePresence initial={false}>
            {list.map((note) => (
              <motion.li
                key={note.id}
                layout={reduce ? false : "position"}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
                transition={springs.snappy}
                data-testid="note-row"
              >
                <button
                  type="button"
                  onClick={() => setEditing({ mode: "edit", note })}
                  className="flex min-h-16 w-full items-start gap-3 px-1 py-3 text-left transition-colors duration-150 hover:bg-surface-1"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      {note.pinned ? (
                        <span className="text-samu">
                          <PinIcon size={14} />
                          <span className="sr-only">Pinned, </span>
                        </span>
                      ) : null}
                      <span className="truncate text-[0.95rem] font-medium text-chalk">{note.title}</span>
                    </span>
                    {firstLine(note.body) ? (
                      <span className="mt-0.5 block truncate text-sm text-muted">{firstLine(note.body)}</span>
                    ) : null}
                    <span className="mt-1 block text-xs text-faint">
                      Edited by {MEMBERS[note.updatedBy].nickname}, {timeAgo(note.updatedAt)}
                    </span>
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <Sheet
        open={editing !== null}
        title={editing?.mode === "edit" ? "Edit note" : "New note"}
        dirty={dirty}
        onClose={() => {
          setDirty(false);
          setEditing(null);
        }}
      >
        {editing ? (
          <NoteEditor
            key={editing.mode === "edit" ? `edit-${editing.note.id}-${editing.note.version}` : "new"}
            note={editing.mode === "edit" ? editing.note : null}
            onSaved={saved}
            onDirtyChange={setDirty}
            onDelete={
              editing.mode === "edit"
                ? () => {
                    const note = editing.note;
                    setDirty(false);
                    setEditing(null);
                    setConfirming(note);
                  }
                : undefined
            }
          />
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={confirming !== null}
        title="Delete this note?"
        description={confirming ? `"${confirming.title}" will be deleted for both of you.` : ""}
        confirmLabel="Delete note"
        onConfirm={() => {
          if (confirming) void remove(confirming);
        }}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
