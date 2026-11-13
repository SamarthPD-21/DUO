import { all, getDb, one, run, tx } from "../db";
import type { GoalRow, MilestoneRow } from "../db/rows";
import type { Goal, UserId } from "../../types";
import { toGoal, toMilestone } from "./mappers";
import { buildSet, ownsTrack } from "./shared";

export function listGoals(user: UserId): Goal[] {
  const db = getDb();
  const goals = all<GoalRow>(
    db,
    "SELECT * FROM goals WHERE user_id=? ORDER BY created_at,id",
    user,
  );
  if (goals.length === 0) return [];
  const placeholders = goals.map(() => "?").join(",");
  const milestones = all<MilestoneRow>(
    db,
    `SELECT * FROM milestones
     WHERE goal_id IN (${placeholders})
     ORDER BY sort,id`,
    ...goals.map((goal) => goal.id),
  );
  const byGoal = new Map<number, ReturnType<typeof toMilestone>[]>();
  for (const row of milestones) {
    const group = byGoal.get(row.goal_id) ?? [];
    group.push(toMilestone(row));
    byGoal.set(row.goal_id, group);
  }
  return goals.map((goal) => toGoal(goal, byGoal.get(goal.id) ?? []));
}

export function getGoal(user: UserId, id: number): Goal | null {
  const db = getDb();
  const row = one<GoalRow>(db, "SELECT * FROM goals WHERE user_id=? AND id=?", user, id);
  if (!row) return null;
  const milestones = all<MilestoneRow>(
    db,
    "SELECT * FROM milestones WHERE goal_id=? ORDER BY sort,id",
    id,
  ).map(toMilestone);
  return toGoal(row, milestones);
}
export interface GoalPatch {
  title?: string;
  description?: string;
  trackId?: number | null;
  targetDate?: string | null;
  status?: "active" | "done";
}

export function createGoal(user: UserId, input: Required<GoalPatch>) {
  const db = getDb();
  if (!ownsTrack(db, user, input.trackId)) return null;
  return tx(db, () => {
    const result = run(
      db,
      `INSERT INTO goals(
         user_id,track_id,title,description,target_date,status,created_at
       ) VALUES(?,?,?,?,?,?,?)`,
      user,
      input.trackId,
      input.title,
      input.description,
      input.targetDate,
      input.status,
      Date.now(),
    );
    const id = Number(result.lastInsertRowid);
    return getGoal(user, id);
  });
}
export function updateGoal(user: UserId, id: number, patch: GoalPatch) {
  const db = getDb();
  if (patch.trackId !== undefined && !ownsTrack(db, user, patch.trackId)) return null;
  const set = buildSet(patch, {
    title: "title",
    description: "description",
    trackId: "track_id",
    targetDate: "target_date",
    status: "status",
  });
  if (set.assignments) {
    run(
      db,
      `UPDATE goals SET ${set.assignments} WHERE user_id=? AND id=?`,
      ...set.values,
      user,
      id,
    );
  }
  return getGoal(user, id);
}
export function deleteGoal(user: UserId, id: number): boolean {
  return run(
    getDb(),
    "DELETE FROM goals WHERE user_id=? AND id=?",
    user,
    id,
  ).changes > 0;
}
