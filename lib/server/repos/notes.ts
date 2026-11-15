import { all, getDb, one, run, tx } from "../db";
import type { NoteRow } from "../db/rows";
import type { Note, UserId } from "../../types";
import { toNote } from "./mappers";
import { buildSet } from "./shared";

export function listNotes(): Note[] {
  return all<NoteRow>(getDb(), "SELECT * FROM notes ORDER BY pinned DESC,updated_at DESC,id DESC").map(toNote);
}

export function getNote(id: number): Note | null {
  const row = one<NoteRow>(getDb(), "SELECT * FROM notes WHERE id=?", id);
  return row ? toNote(row) : null;
}

export function createNote(user: UserId, title: string, body: string, pinned: boolean): Note {
  const db = getDb();
  return tx(db, () => {
    const now = Date.now();
    const result = run(
      db,
      `INSERT INTO notes(title,body,pinned,version,created_by,updated_by,created_at,updated_at)
       VALUES(?,?,?,1,?,?,?,?)`,
      title,
      body,
      pinned ? 1 : 0,
      user,
      user,
      now,
      now,
    );
    const row = one<NoteRow>(db, "SELECT * FROM notes WHERE id=?", Number(result.lastInsertRowid));
    if (!row) throw new Error("Inserted note could not be loaded");
    return toNote(row);
  });
}

export interface NotePatch { title?: string; body?: string; pinned?: boolean }
export type NoteUpdateResult = { note: Note; conflict: boolean } | null;

export function updateNote(id: number, user: UserId, version: number, patch: NotePatch): NoteUpdateResult {
  const db = getDb();
  return tx(db, () => {
    const existing = one<NoteRow>(db, "SELECT * FROM notes WHERE id=?", id);
    if (!existing) return null;
    if (existing.version !== version) return { note: toNote(existing), conflict: true };
    // Nothing to change: keep the version, so the partner's open editor is not told it is stale.
    if (patch.title === undefined && patch.body === undefined && patch.pinned === undefined) {
      return { note: toNote(existing), conflict: false };
    }
    const set = buildSet(
      {
        title: patch.title,
        body: patch.body,
        pinned: patch.pinned === undefined ? undefined : patch.pinned ? 1 : 0,
        version: version + 1,
        updatedBy: user,
        updatedAt: Date.now(),
      },
      {
        title: "title",
        body: "body",
        pinned: "pinned",
        version: "version",
        updatedBy: "updated_by",
        updatedAt: "updated_at",
      },
    );
    run(db, `UPDATE notes SET ${set.assignments} WHERE id=? AND version=?`, ...set.values, id, version);
    const updated = one<NoteRow>(db, "SELECT * FROM notes WHERE id=?", id);
    if (!updated) throw new Error("Updated note could not be loaded");
    return { note: toNote(updated), conflict: false };
  });
}

export function deleteNote(id: number): boolean {
  return run(getDb(), "DELETE FROM notes WHERE id=?", id).changes > 0;
}
