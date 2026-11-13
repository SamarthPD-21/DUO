import { all, getDb, one, run, tx } from "../db";
import type { TaskRow } from "../db/rows";
import type { UserId } from "../../types";
import { toTask } from "./mappers";
import { buildSet, ownsTrack } from "./shared";

export function listTasks(user: UserId, date: string) {
  return all<TaskRow>(
    getDb(),
    "SELECT * FROM tasks WHERE user_id=? AND date=? ORDER BY priority,id",
    user,
    date,
  ).map(toTask);
}
export function getTask(user: UserId, id: number) {
  const row = one<TaskRow>(getDb(), "SELECT * FROM tasks WHERE user_id=? AND id=?", user, id);
  return row ? toTask(row) : null;
}
export function createTask(
  user: UserId,
  input: {
    date: string;
    title: string;
    trackId: number | null;
    estMinutes: number;
    priority: 1 | 2 | 3;
  },
) {
  const db = getDb();
  if (!ownsTrack(db, user, input.trackId)) return null;
  return tx(db, () => {
    const result = run(
      db,
      `INSERT INTO tasks(
         user_id,date,title,track_id,est_minutes,priority,created_at
       ) VALUES(?,?,?,?,?,?,?)`,
      user,
      input.date,
      input.title,
      input.trackId,
      input.estMinutes,
      input.priority,
      Date.now(),
    );
    const id = Number(result.lastInsertRowid);
    const row = one<TaskRow>(db, "SELECT * FROM tasks WHERE user_id=? AND id=?", user, id);
    if (!row) throw new Error("Inserted task could not be loaded");
    return toTask(row);
  });
}
export interface TaskPatch {
  date?: string;
  title?: string;
  trackId?: number | null;
  estMinutes?: number;
  priority?: 1 | 2 | 3;
  done?: boolean;
  doneAt?: number | null;
}
export function updateTask(user: UserId, id: number, patch: TaskPatch) {
  const db = getDb();
  if (patch.trackId !== undefined && !ownsTrack(db, user, patch.trackId)) return null;
  const patchValues = {
    date: patch.date,
    title: patch.title,
    trackId: patch.trackId,
    estMinutes: patch.estMinutes,
    priority: patch.priority,
    done: patch.done === undefined ? undefined : patch.done ? 1 : 0,
    doneAt: patch.doneAt,
  };
  const set = buildSet(patchValues, {
    date: "date",
    title: "title",
    trackId: "track_id",
    estMinutes: "est_minutes",
    priority: "priority",
    done: "done",
    doneAt: "done_at",
  });
  if (set.assignments) {
    const result = run(db, `UPDATE tasks SET ${set.assignments} WHERE user_id=? AND id=?`, ...set.values, user, id);
    if (result.changes === 0) return null;
  }
  return getTask(user, id);
}
export function moveUndoneTasks(user: UserId, from: string, to: string): number {
  const db = getDb();
  return tx(db, () => Number(
    run(db, "UPDATE tasks SET date=? WHERE user_id=? AND date=? AND done=0", to, user, from)
      .changes,
  ));
}
export function deleteTask(user: UserId, id: number): boolean {
  return run(getDb(), "DELETE FROM tasks WHERE user_id=? AND id=?", user, id).changes > 0;
}
