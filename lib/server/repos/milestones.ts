import { all, getDb, one, run, tx } from "../db";
import type { MilestoneRow } from "../db/rows";
import type { UserId } from "../../types";
import { toMilestone } from "./mappers";

export function listMilestones(user: UserId, goalId: number) { return all<MilestoneRow>(getDb(), "SELECT m.* FROM milestones m JOIN goals g ON g.id=m.goal_id WHERE g.user_id=? AND g.id=? ORDER BY m.sort,m.id", user, goalId).map(toMilestone); }
export function createMilestone(user: UserId, goalId: number, title: string) {
  const db = getDb();
  if (!one(db, "SELECT id FROM goals WHERE id=? AND user_id=?", goalId, user)) return null;
  return tx(db, () => {
    const sort = Number(one<{ n: number }>(db, "SELECT COALESCE(MAX(sort),-1)+1 n FROM milestones WHERE goal_id=?", goalId)?.n ?? 0);
    const id = Number(run(db, "INSERT INTO milestones(goal_id,title,sort) VALUES(?,?,?)", goalId, title, sort).lastInsertRowid);
    const row = one<MilestoneRow>(db, "SELECT * FROM milestones WHERE id=? AND goal_id=?", id, goalId);
    return row ? toMilestone(row) : null;
  });
}
export function getMilestone(user: UserId, id: number) { const row = one<MilestoneRow>(getDb(), "SELECT m.* FROM milestones m JOIN goals g ON g.id=m.goal_id WHERE g.user_id=? AND m.id=?", user, id); return row ? toMilestone(row) : null; }
export function updateMilestone(user: UserId, id: number, patch: { title?: string; done?: boolean }) {
  const values: Array<[string, string | number]> = [];
  if (patch.title !== undefined) values.push(["title", patch.title]);
  if (patch.done !== undefined) values.push(["done", patch.done ? 1 : 0]);
  if (values.length > 0) {
    run(getDb(), `UPDATE milestones SET ${values.map(([column]) => `${column}=?`).join(",")} WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)`, ...values.map(([, value]) => value), id, user);
  }
  return getMilestone(user, id);
}
export function deleteMilestone(user: UserId, id: number): boolean { return run(getDb(), "DELETE FROM milestones WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)", id, user).changes > 0; }
