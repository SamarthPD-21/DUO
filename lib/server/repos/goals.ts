import { all, getDb, one, run, tx } from "../db";
import type { GoalRow, MilestoneRow } from "../db/rows";
import type { Goal, UserId } from "../../types";
import { toGoal, toMilestone } from "./mappers";

export function listGoals(user: UserId): Goal[] {
  const db = getDb();
  const goals = all<GoalRow>(db, "SELECT * FROM goals WHERE user_id=? ORDER BY created_at,id", user);
  if (goals.length === 0) return [];
  const placeholders = goals.map(() => "?").join(",");
  const milestones = all<MilestoneRow>(db, `SELECT * FROM milestones WHERE goal_id IN (${placeholders}) ORDER BY sort,id`, ...goals.map((goal) => goal.id));
  const byGoal = new Map<number, ReturnType<typeof toMilestone>[]>();
  for (const row of milestones) {
    const group = byGoal.get(row.goal_id) ?? [];
    group.push(toMilestone(row));
    byGoal.set(row.goal_id, group);
  }
  return goals.map((goal) => toGoal(goal, byGoal.get(goal.id) ?? []));
}

export function getGoal(user: UserId, id: number): Goal | null {
  const row = one<GoalRow>(getDb(), "SELECT * FROM goals WHERE user_id=? AND id=?", user, id);
  return row ? listGoals(user).find((goal) => goal.id === id) ?? null : null;
}
export interface GoalPatch { title?: string; description?: string; trackId?: number | null; targetDate?: string | null; status?: "active" | "done" }
export function createGoal(user: UserId, input: Required<GoalPatch>) {
  const db = getDb();
  if (input.trackId !== null && !one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", input.trackId, user)) return null;
  return tx(db, () => {
    const id = Number(run(db, "INSERT INTO goals(user_id,track_id,title,description,target_date,status,created_at) VALUES(?,?,?,?,?,?,?)", user, input.trackId, input.title, input.description, input.targetDate, input.status, Date.now()).lastInsertRowid);
    return getGoal(user, id);
  });
}
export function updateGoal(user: UserId, id: number, patch: GoalPatch) {
  const db = getDb();
  if (patch.trackId !== undefined && patch.trackId !== null && !one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", patch.trackId, user)) return null;
  const fields: Array<[string, string | number | null]> = [];
  if (patch.title !== undefined) fields.push(["title", patch.title]);
  if (patch.description !== undefined) fields.push(["description", patch.description]);
  if (patch.trackId !== undefined) fields.push(["track_id", patch.trackId]);
  if (patch.targetDate !== undefined) fields.push(["target_date", patch.targetDate]);
  if (patch.status !== undefined) fields.push(["status", patch.status]);
  if (fields.length > 0) run(db, `UPDATE goals SET ${fields.map(([column]) => `${column}=?`).join(",")} WHERE user_id=? AND id=?`, ...fields.map(([, value]) => value), user, id);
  return getGoal(user, id);
}
export function deleteGoal(user: UserId, id: number): boolean { return run(getDb(), "DELETE FROM goals WHERE user_id=? AND id=?", user, id).changes > 0; }
