import { all, insert, one, run, tx, update } from "@/server/db";
import { AppError } from "@/server/errors";
import type { Note, NoteInput, UserId } from "@/shared/types";

/**
 * Notes are shared, so both people can be editing one at the same time. Every change names the version it
 * started from; if the note has moved on, the change is refused and the current note is sent back.
 */

type Row = Omit<Note, "pinned"> & { pinned: number };

const SELECT = `SELECT id,title,body,pinned,version,created_by AS createdBy,updated_by AS updatedBy,
  created_at AS createdAt,updated_at AS updatedAt FROM notes`;
const fromRow = (row: Row): Note => ({ ...row, pinned: row.pinned === 1 });

function getNote(id: number): Note | null {
  const row = one<Row>(`${SELECT} WHERE id=?`, id);
  return row ? fromRow(row) : null;
}

/** The note, if it still is at the version the caller last saw. */
function noteAt(id: number, version: number): Note | null {
  const note = getNote(id);
  if (note && note.version !== version) throw new AppError("conflict", { note });
  return note;
}

export function listNotes(): Note[] {
  return all<Row>(`${SELECT} ORDER BY pinned DESC,updated_at DESC,id DESC`).map(fromRow);
}

export function createNote(user: UserId, { title, body, pinned }: NoteInput, now = Date.now()): Note {
  const id = insert("notes", {
    title,
    body,
    pinned,
    version: 1,
    created_by: user,
    updated_by: user,
    created_at: now,
    updated_at: now,
  });
  return getNote(id)!;
}

export function updateNote(
  user: UserId,
  id: number,
  version: number,
  { title, body, pinned }: Partial<NoteInput>,
): Note | null {
  return tx(() => {
    if (!noteAt(id, version)) return null;
    update("notes", id, {
      title,
      body,
      pinned,
      version: version + 1,
      updated_by: user,
      updated_at: Date.now(),
    });
    return getNote(id);
  });
}

export function deleteNote(id: number, version: number): boolean {
  return tx(() => noteAt(id, version) !== null && run("DELETE FROM notes WHERE id=?", id).changes === 1);
}
