import { all, getDb, one, run, tx } from "../db";
import type { FocusRow } from "../db/rows";
import type { UserId } from "../../types";
import { toFocus } from "./mappers";

export function listFocusSessions(user: UserId, date: string) { return all<FocusRow>(getDb(), "SELECT * FROM focus_sessions WHERE user_id=? AND date=? ORDER BY created_at DESC", user, date).map(toFocus); }
export function createFocusSession(user: UserId, input: { date: string; minutes: number; trackId: number | null; taskId: number | null; note: string }) {
  const db = getDb();
  if (input.trackId !== null && !one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", input.trackId, user)) return null;
  if (input.taskId !== null && !one(db, "SELECT id FROM tasks WHERE id=? AND user_id=?", input.taskId, user)) return null;
  return tx(db, () => {
    const id = Number(run(db, "INSERT INTO focus_sessions(user_id,track_id,task_id,date,minutes,note,created_at) VALUES(?,?,?,?,?,?,?)", user, input.trackId, input.taskId, input.date, input.minutes, input.note, Date.now()).lastInsertRowid);
    const row = one<FocusRow>(db, "SELECT * FROM focus_sessions WHERE user_id=? AND id=?", user, id);
    return row ? toFocus(row) : null;
  });
}
