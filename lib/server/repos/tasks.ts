import { todayInTz } from "../time";
import { FieldConflict } from "../errors";
import { getDb, one, all, run, tx } from "../db";
import type { U, Task, TaskIn, TaskResult } from "../../types";
type Row = {
  id: number;
  user_id: U;
  date: string;
  title: string;
  track_id: number | null;
  est_minutes: number;
  priority: 1 | 2 | 3;
  pinned: number;
  sort: number;
  done: number;
  done_at: number | null;
  created_at: number;
};
function map(r: Row): Task {
  return {
    id: r.id,
    userId: r.user_id,
    date: r.date,
    title: r.title,
    trackId: r.track_id,
    estMinutes: r.est_minutes,
    priority: r.priority,
    pinned: r.pinned === 1,
    sort: r.sort,
    done: r.done === 1,
    doneAt: r.done_at,
    createdAt: r.created_at,
  };
}
export function getTask(user: U, id: number): Task | null {
  const r = one<Row>(getDb(), "SELECT * FROM tasks WHERE id=? AND user_id=?", id, user);
  return r ? map(r) : null;
}
export function listTasks(user: U, date: string): Task[] {
  return all<Row>(
    getDb(),
    `SELECT * FROM tasks WHERE user_id=? AND date=? ORDER BY done,
       CASE WHEN done THEN done_at END DESC,
       CASE WHEN NOT done THEN pinned END DESC,
       CASE WHEN done THEN 0 WHEN pinned THEN sort ELSE priority END,id`,
    user,
    date,
  ).map(map);
}
export function createTask(user: U, input: TaskIn, now = Date.now()): Task | null {
  const db = getDb();
  return tx(db, () => {
    if (
      input.trackId != null &&
      !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", input.trackId, user)
    )
      return null;
    if (input.pinned) {
      const count =
        one<{ n: number }>(
          db,
          "SELECT COUNT(*) AS n FROM tasks WHERE user_id=? AND date=? AND pinned=1",
          user,
          input.date,
        )?.n ?? 0;
      if (count >= 3) throw new FieldConflict("pinned");
    }
    const max = one<{ n: number }>(
      db,
      "SELECT COALESCE(MAX(sort),-1)+1 AS n FROM tasks WHERE user_id=? AND date=? AND pinned=?",
      user,
      input.date,
      input.pinned ? 1 : 0,
    )!;
    const result = run(
      db,
      `INSERT INTO tasks(user_id,date,title,track_id,est_minutes,priority,pinned,sort,done,done_at,
        created_at) VALUES(?,?,?,?,?,?,?,?,0,NULL,?)`,
      user,
      input.date,
      input.title,
      input.trackId ?? null,
      input.estMinutes,
      input.priority,
      input.pinned ? 1 : 0,
      max.n,
      now,
    );
    return getTask(user, Number(result.lastInsertRowid));
  });
}
export function updateTask(
  user: U,
  id: number,
  patch: Partial<TaskIn & { done: boolean }>,
  now = Date.now(),
): TaskResult | null {
  const db = getDb();
  return tx(db, () => {
    const beforeRow = one<Row>(db, "SELECT * FROM tasks WHERE id=? AND user_id=?", id, user);
    if (!beforeRow) return null;
    const before = map(beforeRow);
    const mergedDate = patch.date ?? before.date;
    const mergedPinned = patch.pinned ?? before.pinned;
    const today = todayInTz(new Date(now));
    if ((patch.done ?? before.done) && mergedDate > today) throw new Error("invalid");
    if (
      patch.trackId !== undefined &&
      patch.trackId !== null &&
      !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", patch.trackId, user)
    )
      return null;
    const adding = mergedPinned && (!before.pinned || before.date !== mergedDate);
    if (adding) {
      const count =
        one<{ n: number }>(
          db,
          "SELECT COUNT(*) AS n FROM tasks WHERE user_id=? AND date=? AND pinned=1 AND id<>?",
          user,
          mergedDate,
          id,
        )?.n ?? 0;
      if (count >= 3) throw new FieldConflict("pinned");
    }
    const sets: string[] = [];
    const values: (string | number | null)[] = [];
    for (const [column, key] of [
      ["title", "title"],
      ["date", "date"],
      ["track_id", "trackId"],
      ["est_minutes", "estMinutes"],
      ["priority", "priority"],
      ["pinned", "pinned"],
    ] as const) {
      if (patch[key] !== undefined) {
        sets.push(`${column}=?`);
        values.push(key === "pinned" ? (patch[key] ? 1 : 0) : patch[key] == null ? null : patch[key]);
      }
    }
    if (patch.done !== undefined) {
      if (patch.done && !before.done) {
        sets.push("done=?", "done_at=?");
        values.push(1, now);
      } else if (!patch.done && before.done) {
        sets.push("done=?", "done_at=?");
        values.push(0, null);
      }
    }
    if (!sets.length) return { task: before, drawMark: false };
    if (adding) {
      const max =
        one<{ n: number }>(
          db,
          "SELECT COALESCE(MAX(sort),-1)+1 AS n FROM tasks WHERE user_id=? AND date=? AND pinned=1 AND id<>?",
          user,
          mergedDate,
          id,
        )?.n ?? 0;
      sets.push("sort=?");
      values.push(max);
    }
    values.push(id, user);
    run(db, `UPDATE tasks SET ${sets.join(",")} WHERE id=? AND user_id=?`, ...values);
    const task = getTask(user, id);
    if (!task) return null;
    const drawMark =
      !before.done &&
      task.done &&
      task.date === today &&
      run(db, "INSERT OR IGNORE INTO marks(user_id,date) VALUES(?,?)", user, today).changes === 1;
    return { task, drawMark };
  });
}
export function deleteTask(user: U, id: number): boolean {
  const db = getDb();
  if (!getTask(user, id)) return false;
  tx(db, () => {
    run(db, "UPDATE focus SET task_id=NULL WHERE user_id=? AND task_id=?", user, id);
    run(db, "DELETE FROM tasks WHERE id=? AND user_id=?", id, user);
  });
  return true;
}
