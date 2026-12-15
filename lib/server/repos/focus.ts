import { getDb, one, all, run, tx } from "../db";
import type { U, Focus, FocusIn } from "../../types";
import { FocusConflict } from "../errors";
type Row = {
  id: number;
  user_id: U;
  track_id: number | null;
  task_id: number | null;
  date: string;
  minutes: number;
  note: string;
  created_at: number;
  request_id: string | null;
};
function map(r: Row): Focus {
  return {
    id: r.id,
    userId: r.user_id,
    trackId: r.track_id,
    taskId: r.task_id,
    date: r.date,
    minutes: r.minutes,
    note: r.note,
    createdAt: r.created_at,
  };
}
export function listFocusSessions(user: U, date: string): Focus[] {
  return all<Row>(
    getDb(),
    "SELECT * FROM focus WHERE user_id=? AND date=? ORDER BY created_at DESC,id DESC",
    user,
    date,
  ).map(map);
}
export function createFocus(user: U, input: FocusIn, now = Date.now()) {
  const db = getDb();
  return tx(db, () => {
    const replay = one<Row>(
      db,
      "SELECT * FROM focus WHERE user_id=? AND request_id=?",
      user,
      input.requestId,
    );
    if (replay) {
      const same =
        replay.track_id === input.trackId &&
        replay.task_id === input.taskId &&
        replay.date === input.date &&
        replay.minutes === input.minutes &&
        replay.note === input.note;
      if (!same) throw new FocusConflict(map(replay));
      return { focus: map(replay), status: 200 };
    }
    if (
      input.trackId != null &&
      !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", input.trackId, user)
    )
      return null;
    if (
      input.taskId != null &&
      !one(db, "SELECT 1 FROM tasks WHERE id=? AND user_id=?", input.taskId, user)
    )
      return null;
    const result = run(
      db,
      "INSERT INTO focus(user_id,track_id,task_id,date,minutes,note,created_at,request_id) VALUES(?,?,?,?,?,?,?,?)",
      user,
      input.trackId ?? null,
      input.taskId ?? null,
      input.date,
      input.minutes,
      input.note,
      now,
      input.requestId,
    );
    return {
      status: 201,
      focus: map(one<Row>(db, "SELECT * FROM focus WHERE id=?", Number(result.lastInsertRowid))!),
    };
  });
}
export function deleteFocus(user: U, id: number): boolean {
  if (!one(getDb(), "SELECT 1 FROM focus WHERE id=? AND user_id=?", id, user)) return false;
  run(getDb(), "DELETE FROM focus WHERE id=? AND user_id=?", id, user);
  return true;
}
