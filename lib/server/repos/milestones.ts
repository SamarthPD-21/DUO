import { getDb, one, run } from "../db";
import type { U, Step } from "../../types";
export function getMilestone(user: U, id: number): Step | null {
  const r = one<{ id: number; goal_id: number; title: string; done: number; sort: number }>(
    getDb(),
    "SELECT m.* FROM milestones m JOIN goals g ON g.id=m.goal_id WHERE m.id=? AND g.user_id=?",
    id,
    user,
  );
  return r ? { id: r.id, goalId: r.goal_id, title: r.title, done: r.done === 1, sort: r.sort } : null;
}
export function createMilestone(user: U, goalId: number, title: string): Step | null {
  const db = getDb();
  if (!one(db, "SELECT 1 FROM goals WHERE id=? AND user_id=?", goalId, user)) return null;
  const n = one<{ n: number }>(
    db,
    "SELECT COALESCE(MAX(sort),-1)+1 AS n FROM milestones WHERE goal_id=?",
    goalId,
  )!;
  const result = run(
    db,
    "INSERT INTO milestones(goal_id,title,done,sort) VALUES(?, ?,0,?)",
    goalId,
    title,
    n.n,
  );
  return getMilestone(user, Number(result.lastInsertRowid));
}
export function updateMilestone(
  user: U,
  id: number,
  patch: { title?: string; done?: boolean },
): Step | null {
  if (!getMilestone(user, id)) return null;
  const sets: string[] = [];
  const vals: (string | number)[] = [];
  if (patch.title !== undefined) {
    sets.push("title=?");
    vals.push(patch.title);
  }
  if (patch.done !== undefined) {
    sets.push("done=?");
    vals.push(patch.done ? 1 : 0);
  }
  if (!sets.length) return getMilestone(user, id);
  const db = getDb();
  run(
    db,
    `UPDATE milestones SET ${sets.join(",")} WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)`,
    ...vals,
    id,
    user,
  );
  return getMilestone(user, id);
}
export function deleteMilestone(user: U, id: number): boolean {
  if (!getMilestone(user, id)) return false;
  run(
    getDb(),
    "DELETE FROM milestones WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)",
    id,
    user,
  );
  return true;
}
