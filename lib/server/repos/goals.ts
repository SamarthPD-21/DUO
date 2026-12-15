import { getDb, one, all, run, tx } from "../db";
import type { U, Goal, GoalIn } from "../../types";
type Row = {
  id: number;
  user_id: U;
  track_id: number | null;
  title: string;
  description: string;
  target_date: string | null;
  status: "active" | "done";
  created_at: number;
};
export function getGoal(user: U, id: number): Goal | null {
  const r = one<Row>(getDb(), "SELECT * FROM goals WHERE id=? AND user_id=?", id, user);
  return r ? goalMap(r) : null;
}
export function listGoals(user?: U): Goal[] {
  const db = getDb();
  const rows = user
    ? all<Row>(db, "SELECT * FROM goals WHERE user_id=? ORDER BY status,title,id", user)
    : all<Row>(db, "SELECT * FROM goals ORDER BY status,title,id");
  return rows.map(goalMap);
}
function goalMap(r: Row): Goal {
  const ms = all<{ id: number; goal_id: number; title: string; done: number; sort: number }>(
    getDb(),
    "SELECT * FROM milestones WHERE goal_id=? ORDER BY sort,id",
    r.id,
  ).map((m) => ({ id: m.id, goalId: m.goal_id, title: m.title, done: m.done === 1, sort: m.sort }));
  return {
    id: r.id,
    userId: r.user_id,
    trackId: r.track_id,
    title: r.title,
    description: r.description,
    targetDate: r.target_date,
    status: r.status,
    createdAt: r.created_at,
    milestones: ms,
  };
}
export function createGoal(user: U, input: GoalIn): Goal | null {
  const db = getDb();
  if (
    input.trackId != null &&
    !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", input.trackId, user)
  )
    return null;
  const result = run(
    db,
    "INSERT INTO goals(user_id,track_id,title,description,target_date,status,created_at) VALUES(?,?,?,?,?,?,?)",
    user,
    input.trackId ?? null,
    input.title,
    input.description,
    input.targetDate,
    input.status,
    Date.now(),
  );
  return getGoal(user, Number(result.lastInsertRowid));
}
export function updateGoal(user: U, id: number, patch: Partial<GoalIn>): Goal | null {
  const db = getDb();
  if (!getGoal(user, id)) return null;
  if (
    patch.trackId != null &&
    !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", patch.trackId, user)
  )
    return null;
  const fields: Record<string, unknown> = {
    track_id: patch.trackId,
    title: patch.title,
    description: patch.description,
    target_date: patch.targetDate,
    status: patch.status,
  };
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (!entries.length) return getGoal(user, id);
  return tx(db, () => {
    run(
      db,
      `UPDATE goals SET ${entries.map(([k]) => `${k}=?`).join(",")} WHERE id=? AND user_id=?`,
      ...entries.map(([, v]) => v as string | number | null),
      id,
      user,
    );
    return getGoal(user, id);
  });
}
export function deleteGoal(user: U, id: number): boolean {
  if (!getGoal(user, id)) return false;
  run(getDb(), "DELETE FROM goals WHERE id=? AND user_id=?", id, user);
  return true;
}
