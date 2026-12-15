import { NoteConflict } from "../errors";
import { getDb, one, all, run, tx } from "../db";
import type { U, Note, NoteIn } from "../../types";
type Row = {
  id: number;
  title: string;
  body: string;
  pinned: number;
  version: number;
  created_by: U;
  updated_by: U;
  created_at: number;
  updated_at: number;
};
function map(r: Row): Note {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    pinned: r.pinned === 1,
    version: r.version,
    createdBy: r.created_by,
    updatedBy: r.updated_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
export function listNotes(): Note[] {
  return all<Row>(getDb(), "SELECT * FROM notes ORDER BY pinned DESC,updated_at DESC,id DESC").map(map);
}
export function getNote(id: number): Note | null {
  const r = one<Row>(getDb(), "SELECT * FROM notes WHERE id=?", id);
  return r ? map(r) : null;
}
export function createNote(user: U, input: NoteIn): Note {
  const r = run(
    getDb(),
    "INSERT INTO notes(title,body,pinned,version,created_by,updated_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
    input.title,
    input.body,
    input.pinned ? 1 : 0,
    1,
    user,
    user,
    Date.now(),
    Date.now(),
  );
  return getNote(Number(r.lastInsertRowid))!;
}
export function updateNote(user: U, id: number, version: number, patch: Partial<NoteIn>): Note | null {
  const db = getDb();
  return tx(db, () => {
    const r = one<Row>(db, "SELECT * FROM notes WHERE id=?", id);
    if (!r) return null;
    if (r.version !== version) throw new NoteConflict(map(r));
    const entries: string[] = [];
    const vals: (string | number)[] = [];
    if (patch.title !== undefined) {
      entries.push("title=?");
      vals.push(patch.title);
    }
    if (patch.body !== undefined) {
      entries.push("body=?");
      vals.push(patch.body);
    }
    if (patch.pinned !== undefined) {
      entries.push("pinned=?");
      vals.push(patch.pinned ? 1 : 0);
    }
    if (!entries.length) return map(r);
    entries.push("version=?", "updated_by=?", "updated_at=?");
    vals.push(r.version + 1, user, Date.now(), id, version);
    const result = run(db, `UPDATE notes SET ${entries.join(",")} WHERE id=? AND version=?`, ...vals);
    if (Number(result.changes) !== 1) throw new NoteConflict(map(r));
    return getNote(id);
  });
}
export function deleteNote(id: number, version: number) {
  const db = getDb();
  return tx(db, () => {
    if (run(db, "DELETE FROM notes WHERE id=? AND version=?", id, version).changes === 1) return true;
    const current = getNote(id);
    if (current) throw new NoteConflict(current);
    return false;
  });
}
