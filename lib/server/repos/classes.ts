import { all, getDb, one, run, tx } from "../db";
import type { ClassRow } from "../db/rows";
import type { ClassInput, ClassSlot, UserId } from "../../types";
import { toClass } from "./mappers";
import { buildSet } from "./shared";

export type ClassValues = Omit<ClassInput, "weekday"> & { weekday: 1|2|3|4|5|6|7; location: string; note: string };

export function listClasses(): ClassSlot[] {
  return all<ClassRow>(getDb(), "SELECT * FROM classes ORDER BY weekday,start_time,id").map(toClass);
}

export function getClass(id: number): ClassSlot | null {
  const row = one<ClassRow>(getDb(), "SELECT * FROM classes WHERE id=?", id);
  return row ? toClass(row) : null;
}

export function createClass(user: UserId, input: ClassValues): ClassSlot {
  const db = getDb();
  return tx(db, () => {
    const result = run(
      db,
      `INSERT INTO classes(title,weekday,start_time,end_time,location,who,note,created_by,created_at)
       VALUES(?,?,?,?,?,?,?,?,?)`,
      input.title,
      input.weekday,
      input.start,
      input.end,
      input.location,
      input.who,
      input.note,
      user,
      Date.now(),
    );
    const row = one<ClassRow>(db, "SELECT * FROM classes WHERE id=?", Number(result.lastInsertRowid));
    if (!row) throw new Error("Inserted class could not be loaded");
    return toClass(row);
  });
}

export type ClassPatch = Partial<ClassValues>;

/**
 * Applies the patch only if the resulting start/end are still in order, checked against the row
 * as it is at write time. Returns "times" when the combination would be invalid.
 */
export function updateClass(id: number, patch: ClassPatch): ClassSlot | "times" | null {
  const db = getDb();
  return tx(db, () => {
    const existing = getClass(id);
    if (!existing) return null;
    if ((patch.start ?? existing.start) >= (patch.end ?? existing.end)) return "times";
    return applyClassPatch(id, patch);
  });
}

function applyClassPatch(id: number, patch: ClassPatch): ClassSlot | null {
  const set = buildSet(
    {
      title: patch.title,
      weekday: patch.weekday,
      start: patch.start,
      end: patch.end,
      location: patch.location,
      who: patch.who,
      note: patch.note,
    },
    {
      title: "title",
      weekday: "weekday",
      start: "start_time",
      end: "end_time",
      location: "location",
      who: "who",
      note: "note",
    },
  );
  if (set.assignments) {
    const result = run(getDb(), `UPDATE classes SET ${set.assignments} WHERE id=?`, ...set.values, id);
    if (!result.changes) return null;
  }
  return getClass(id);
}

export function deleteClass(id: number): boolean {
  return run(getDb(), "DELETE FROM classes WHERE id=?", id).changes > 0;
}
