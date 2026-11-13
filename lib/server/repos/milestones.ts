import { all, getDb, one, run, tx } from "../db";
import type { MilestoneRow } from "../db/rows";
import type { UserId } from "../../types";
import { toMilestone } from "./mappers";
import { buildSet } from "./shared";

export function listMilestones(user: UserId, goalId: number) {
  return all<MilestoneRow>(
    getDb(),
    `SELECT m.*
     FROM milestones m
     JOIN goals g ON g.id=m.goal_id
     WHERE g.user_id=? AND g.id=?
     ORDER BY m.sort,m.id`,
    user,
    goalId,
  ).map(toMilestone);
}

export function createMilestone(user: UserId, goalId: number, title: string) {
  const db = getDb();
  if (!one(db, "SELECT id FROM goals WHERE id=? AND user_id=?", goalId, user)) {
    return null;
  }
  return tx(db, () => {
    const row = one<{ n: number }>(
      db,
      "SELECT COALESCE(MAX(sort),-1)+1 n FROM milestones WHERE goal_id=?",
      goalId,
    );
    const sort = Number(row?.n ?? 0);
    const result = run(
      db,
      "INSERT INTO milestones(goal_id,title,sort) VALUES(?,?,?)",
      goalId,
      title,
      sort,
    );
    const milestone = one<MilestoneRow>(
      db,
      "SELECT * FROM milestones WHERE id=? AND goal_id=?",
      Number(result.lastInsertRowid),
      goalId,
    );
    return milestone ? toMilestone(milestone) : null;
  });
}

export function getMilestone(user: UserId, id: number) {
  const row = one<MilestoneRow>(
    getDb(),
    `SELECT m.*
     FROM milestones m
     JOIN goals g ON g.id=m.goal_id
     WHERE g.user_id=? AND m.id=?`,
    user,
    id,
  );
  return row ? toMilestone(row) : null;
}

export function updateMilestone(
  user: UserId,
  id: number,
  patch: { title?: string; done?: boolean },
) {
  const set = buildSet(
    {
      title: patch.title,
      done: patch.done === undefined ? undefined : patch.done ? 1 : 0,
    },
    { title: "title", done: "done" },
  );
  if (set.assignments) {
    run(
      getDb(),
      `UPDATE milestones SET ${set.assignments}
       WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)`,
      ...set.values,
      id,
      user,
    );
  }
  return getMilestone(user, id);
}

export function deleteMilestone(user: UserId, id: number): boolean {
  return run(
    getDb(),
    `DELETE FROM milestones
     WHERE id=? AND goal_id IN (SELECT id FROM goals WHERE user_id=?)`,
    id,
    user,
  ).changes > 0;
}
