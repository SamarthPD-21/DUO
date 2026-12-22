import { all, insert, one, run, tx } from "@/server/db";
import { AppError } from "@/server/errors";
import type { FocusInput, FocusSession, UserId } from "@/shared/types";
import { requireTrack } from "./tracks";

const COLUMNS = `id,user_id AS userId,track_id AS trackId,task_id AS taskId,date,minutes,note,
  created_at AS createdAt`;

export function listFocus(user: UserId, date: string): FocusSession[] {
  return all<FocusSession>(
    `SELECT ${COLUMNS} FROM focus WHERE user_id=? AND date=? ORDER BY created_at DESC,id DESC`,
    user,
    date,
  );
}

/**
 * Saves focused time once per request id, so a retry after a lost reply cannot count twice. A reused id
 * with different contents is a conflict that carries the stored session.
 */
export function createFocus(user: UserId, input: FocusInput, now = Date.now()) {
  return tx(() => {
    const stored = one<FocusSession>(
      `SELECT ${COLUMNS} FROM focus WHERE user_id=? AND request_id=?`,
      user,
      input.requestId,
    );
    if (stored) {
      const same = (["date", "trackId", "taskId", "minutes", "note"] as const).every(
        (key) => stored[key] === input[key],
      );
      if (!same) throw new AppError("conflict", { focus: stored });
      return { focus: stored, isNew: false };
    }
    requireTrack(user, input.trackId);
    if (input.taskId !== null && !one("SELECT 1 FROM tasks WHERE id=? AND user_id=?", input.taskId, user)) {
      throw new AppError("missing");
    }
    const id = insert("focus", {
      user_id: user,
      track_id: input.trackId,
      task_id: input.taskId,
      date: input.date,
      minutes: input.minutes,
      note: input.note,
      created_at: now,
      request_id: input.requestId,
    });
    return { focus: one<FocusSession>(`SELECT ${COLUMNS} FROM focus WHERE id=?`, id)!, isNew: true };
  });
}

export function deleteFocus(user: UserId, id: number): boolean {
  return run("DELETE FROM focus WHERE id=? AND user_id=?", id, user).changes === 1;
}
