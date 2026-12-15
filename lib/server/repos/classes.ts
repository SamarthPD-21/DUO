import { getDb, one, all, run, tx } from "../db";
import type { U, ClassIn, Slot } from "../../types";
type Row = {
  id: number;
  title: string;
  weekday: number;
  start_time: string;
  end_time: string;
  location: string;
  who: "samu" | "sansu" | "both";
  note: string;
  created_by: U;
  created_at: number;
};
function map(r: Row): Slot {
  return {
    id: r.id,
    createdAt: r.created_at,
    createdBy: r.created_by,
    title: r.title,
    weekday: r.weekday,
    start: r.start_time,
    end: r.end_time,
    location: r.location,
    who: r.who,
    note: r.note,
  };
}
export function listClasses(): Slot[] {
  return all<Row>(getDb(), "SELECT * FROM classes ORDER BY weekday,start_time,id").map(map);
}
export function getClass(id: number): Slot | null {
  const r = one<Row>(getDb(), "SELECT * FROM classes WHERE id=?", id);
  return r ? map(r) : null;
}
export function createClass(user: U, input: ClassIn): Slot {
  if (input.start >= input.end) throw new Error("invalid");
  const r = run(
    getDb(),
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
  return getClass(Number(r.lastInsertRowid))!;
}
export function updateClass(id: number, patch: Partial<ClassIn>): Slot | null {
  return tx(getDb(), () => {
    const before = getClass(id);
    if (!before) return null;
    if ((patch.start ?? before.start) >= (patch.end ?? before.end)) throw new Error("invalid");
    const mapFields: Record<string, string> = {
      weekday: "weekday",
      title: "title",
      start: "start_time",
      end: "end_time",
      location: "location",
      who: "who",
      note: "note",
    };
    const entries = Object.entries(patch)
      .filter(([k]) => mapFields[k])
      .map(([k, v]) => [mapFields[k], v] as const);
    if (!entries.length) return getClass(id);
    run(
      getDb(),
      `UPDATE classes SET ${entries.map(([k]) => `${k}=?`).join(",")} WHERE id=?`,
      ...entries.map(([, v]) => v as string | number),
      id,
    );
    return getClass(id);
  });
}
export function deleteClass(id: number): boolean {
  if (!getClass(id)) return false;
  run(getDb(), "DELETE FROM classes WHERE id=?", id);
  return true;
}
