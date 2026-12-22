import { all, insert, one, run, tx, update } from "@/server/db";
import { requireTrack } from "@/server/today/tracks";
import type { Goal, GoalInput, Milestone, UserId } from "@/shared/types";

type MilestoneRow = Omit<Milestone, "done"> & { done: number };

const SELECT = `SELECT id,user_id AS userId,track_id AS trackId,title,description,target_date AS targetDate,
  status,created_at AS createdAt FROM goals`;
const SELECT_MILESTONE = `SELECT m.id,m.goal_id AS goalId,m.title,m.done,m.sort
  FROM milestones m JOIN goals g ON g.id=m.goal_id`;
const toMilestone = (row: MilestoneRow): Milestone => ({ ...row, done: row.done === 1 });

function toColumns(input: Partial<GoalInput>) {
  return {
    track_id: input.trackId,
    title: input.title,
    description: input.description,
    target_date: input.targetDate,
    status: input.status,
  };
}

function withMilestones(goal: Omit<Goal, "milestones">): Goal {
  const rows = all<MilestoneRow>(`${SELECT_MILESTONE} WHERE m.goal_id=? ORDER BY m.sort,m.id`, goal.id);
  return { ...goal, milestones: rows.map(toMilestone) };
}

function getGoal(user: UserId, id: number): Goal | null {
  const goal = one<Omit<Goal, "milestones">>(`${SELECT} WHERE id=? AND user_id=?`, id, user);
  return goal ? withMilestones(goal) : null;
}

/** Both people see each other's goals; only the owner can change one. */
export function listGoals(): Goal[] {
  return all<Omit<Goal, "milestones">>(`${SELECT} ORDER BY status,title,id`).map(withMilestones);
}

export function createGoal(user: UserId, input: GoalInput): Goal {
  requireTrack(user, input.trackId);
  return getGoal(user, insert("goals", { ...toColumns(input), user_id: user, created_at: Date.now() }))!;
}

export function updateGoal(user: UserId, id: number, patch: Partial<GoalInput>): Goal | null {
  return tx(() => {
    if (!getGoal(user, id)) return null;
    requireTrack(user, patch.trackId);
    update("goals", id, toColumns(patch));
    return getGoal(user, id);
  });
}

export function deleteGoal(user: UserId, id: number): boolean {
  return run("DELETE FROM goals WHERE id=? AND user_id=?", id, user).changes === 1;
}

function getMilestone(user: UserId, id: number): Milestone | null {
  const row = one<MilestoneRow>(`${SELECT_MILESTONE} WHERE m.id=? AND g.user_id=?`, id, user);
  return row ? toMilestone(row) : null;
}

export function createMilestone(user: UserId, goalId: number, title: string): Milestone | null {
  return tx(() => {
    if (!getGoal(user, goalId)) return null;
    const { sort } = one<{ sort: number }>(
      "SELECT COALESCE(MAX(sort),-1)+1 AS sort FROM milestones WHERE goal_id=?",
      goalId,
    )!;
    return getMilestone(user, insert("milestones", { goal_id: goalId, title, done: false, sort }));
  });
}

export function updateMilestone(
  user: UserId,
  id: number,
  patch: { title?: string; done?: boolean },
): Milestone | null {
  if (!getMilestone(user, id)) return null;
  update("milestones", id, patch);
  return getMilestone(user, id);
}

export function deleteMilestone(user: UserId, id: number): boolean {
  if (!getMilestone(user, id)) return false;
  return run("DELETE FROM milestones WHERE id=?", id).changes === 1;
}
