import { all, getDb, one, run, tx } from "../db";
import type { TaskRow } from "../db/rows";
import type { UserId } from "../../types";
import { toTask } from "./mappers";

export function listTasks(user: UserId, date: string) {
  return all<TaskRow>(getDb(), "SELECT * FROM tasks WHERE user_id=? AND date=? ORDER BY priority,id", user, date).map(toTask);
}
export function getTask(user: UserId, id: number) {
  const row = one<TaskRow>(getDb(), "SELECT * FROM tasks WHERE user_id=? AND id=?", user, id);
  return row ? toTask(row) : null;
}
export function createTask(user: UserId, input: { date: string; title: string; trackId: number | null; estMinutes: number; priority: 1 | 2 | 3 }) {
  const db = getDb();
  if (input.trackId !== null && !one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", input.trackId, user)) return null;
  return tx(db, () => {
    const id = Number(run(db, "INSERT INTO tasks(user_id,date,title,track_id,est_minutes,priority,created_at) VALUES(?,?,?,?,?,?,?)", user, input.date, input.title, input.trackId, input.estMinutes, input.priority, Date.now()).lastInsertRowid);
    const row = one<TaskRow>(db, "SELECT * FROM tasks WHERE user_id=? AND id=?", user, id);
    if (!row) throw new Error("Inserted task could not be loaded");
    return toTask(row);
  });
}
export interface TaskPatch { date?: string; title?: string; trackId?: number | null; estMinutes?: number; priority?: 1 | 2 | 3; done?: boolean; doneAt?: number | null }
export function updateTask(user: UserId, id: number, patch: TaskPatch) {
  const db = getDb();
  if (patch.trackId !== undefined && patch.trackId !== null && !one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", patch.trackId, user)) return null;
  const columns: Array<[keyof TaskPatch, string, string | number | null]> = [];
  if (patch.date !== undefined) columns.push(["date", "date", patch.date]);
  if (patch.title !== undefined) columns.push(["title", "title", patch.title]);
  if (patch.trackId !== undefined) columns.push(["trackId", "track_id", patch.trackId]);
  if (patch.estMinutes !== undefined) columns.push(["estMinutes", "est_minutes", patch.estMinutes]);
  if (patch.priority !== undefined) columns.push(["priority", "priority", patch.priority]);
  if (patch.done !== undefined) columns.push(["done", "done", patch.done ? 1 : 0]);
  if (patch.doneAt !== undefined) columns.push(["doneAt", "done_at", patch.doneAt]);
  if (columns.length > 0) {
    const values = columns.map(([, , value]) => value);
    const assignments = columns.map(([, column]) => `${column}=?`).join(",");
    const result = run(db, `UPDATE tasks SET ${assignments} WHERE user_id=? AND id=?`, ...values, user, id);
    if (result.changes === 0) return null;
  }
  return getTask(user, id);
}
export function moveUndoneTasks(user: UserId, from: string, to: string): number {
  return tx(getDb(), () => Number(run(getDb(), "UPDATE tasks SET date=? WHERE user_id=? AND date=? AND done=0", to, user, from).changes));
}
export function deleteTask(user: UserId, id: number): boolean {
  return run(getDb(), "DELETE FROM tasks WHERE user_id=? AND id=?", user, id).changes > 0;
}
