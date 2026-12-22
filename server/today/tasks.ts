import { all, insert, one, run, tx, update } from "@/server/db";
import { AppError, invalid } from "@/server/errors";
import { todayInZone } from "@/server/time";
import type { Task, TaskInput, TaskResult, UserId } from "@/shared/types";
import { requireTrack } from "./tracks";

const MAX_PINNED = 3;

type Row = {
  id: number;
  user_id: UserId;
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

function fromRow(row: Row): Task {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    title: row.title,
    trackId: row.track_id,
    estMinutes: row.est_minutes,
    priority: row.priority,
    pinned: row.pinned === 1,
    sort: row.sort,
    done: row.done === 1,
    doneAt: row.done_at,
    createdAt: row.created_at,
  };
}

function toColumns(input: Partial<TaskInput>) {
  return {
    date: input.date,
    title: input.title,
    track_id: input.trackId,
    est_minutes: input.estMinutes,
    priority: input.priority,
    pinned: input.pinned,
  };
}

function getTask(user: UserId, id: number): Task | null {
  const row = one<Row>("SELECT * FROM tasks WHERE id=? AND user_id=?", id, user);
  return row ? fromRow(row) : null;
}

/** Open tasks first (pinned, then by priority), then finished ones, latest first. */
export function listTasks(user: UserId, date: string): Task[] {
  return all<Row>(
    `SELECT * FROM tasks WHERE user_id=? AND date=? ORDER BY done,
       CASE WHEN done THEN done_at END DESC,
       CASE WHEN NOT done THEN pinned END DESC,
       CASE WHEN done THEN 0 WHEN pinned THEN sort ELSE priority END,id`,
    user,
    date,
  ).map(fromRow);
}

/** The next free place among a day's pinned or unpinned tasks. */
function nextSort(user: UserId, date: string, pinned: boolean): number {
  const row = one<{ count: number; next: number }>(
    `SELECT COUNT(*) AS count,COALESCE(MAX(sort),-1)+1 AS next FROM tasks
     WHERE user_id=? AND date=? AND pinned=?`,
    user,
    date,
    Number(pinned),
  )!;
  if (pinned && row.count >= MAX_PINNED) throw new AppError("conflict", { field: "pinned" });
  return row.next;
}

export function createTask(user: UserId, input: TaskInput, now = Date.now()): Task {
  return tx(() => {
    requireTrack(user, input.trackId);
    const id = insert("tasks", {
      ...toColumns(input),
      user_id: user,
      sort: nextSort(user, input.date, input.pinned),
      created_at: now,
    });
    return getTask(user, id)!;
  });
}

export function updateTask(
  user: UserId,
  id: number,
  patch: Partial<TaskInput & { done: boolean }>,
  now = Date.now(),
): TaskResult | null {
  return tx(() => {
    const before = getTask(user, id);
    if (!before) return null;
    const today = todayInZone(now);
    const after = { ...before, ...patch };
    if (after.done && after.date > today) throw invalid("done");
    requireTrack(user, patch.trackId);

    const joinsPinned = after.pinned && (!before.pinned || before.date !== after.date);
    const finished = after.done && !before.done;
    const reopened = !after.done && before.done;
    update("tasks", id, {
      ...toColumns(patch),
      sort: joinsPinned ? nextSort(user, after.date, true) : undefined,
      done: after.done,
      done_at: finished ? now : reopened ? null : undefined,
    });
    // The day's mark is drawn once, by the first task finished on the day itself.
    const drawMark =
      finished &&
      after.date === today &&
      run("INSERT OR IGNORE INTO marks(user_id,date) VALUES(?,?)", user, today).changes === 1;
    return { task: getTask(user, id)!, drawMark };
  });
}

/** Focus time spent on the task is kept. */
export function deleteTask(user: UserId, id: number): boolean {
  return tx(() => {
    run("UPDATE focus SET task_id=NULL WHERE user_id=? AND task_id=?", user, id);
    return run("DELETE FROM tasks WHERE id=? AND user_id=?", id, user).changes === 1;
  });
}
