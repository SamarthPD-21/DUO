import { all, getDb, one, run, tx } from "../db";
import type { DayGoalRow, DayPlanRow } from "../db/rows";
import type { DayGoal, DayPlan, DayGoalInput, UserId } from "../../types";
import { toDayGoal, toDayPlan } from "./mappers";
import { ownsTrack, buildSet } from "./shared";

const users: readonly UserId[] = ["samu", "sansu"];

export function getDayPlans(date: string): Record<UserId, DayPlan> {
  const db = getDb();
  const plans = all<DayPlanRow>(db, "SELECT * FROM day_plans WHERE date=?", date);
  const goals = all<DayGoalRow>(
    db,
    "SELECT * FROM day_goals WHERE date=? ORDER BY user_id,sort,id",
    date,
  );
  const byUser = new Map<UserId, DayGoal[]>(users.map((user) => [user, []]));
  for (const goal of goals) byUser.get(goal.user_id)?.push(toDayGoal(goal));
  const planByUser = new Map(plans.map((plan) => [plan.user_id, plan]));
  const emptyPlan = (userId: UserId): DayPlanRow => ({ user_id: userId, date, mission: "" });
  return {
    samu: toDayPlan(planByUser.get("samu") ?? emptyPlan("samu"), byUser.get("samu")),
    sansu: toDayPlan(planByUser.get("sansu") ?? emptyPlan("sansu"), byUser.get("sansu")),
  };
}

export function setMission(
  user: UserId,
  date: string,
  mission: string,
): { userId: UserId; date: string; mission: string } {
  const db = getDb();
  run(
    db,
    `INSERT INTO day_plans(user_id,date,mission) VALUES(?,?,?)
     ON CONFLICT(user_id,date) DO UPDATE SET mission=excluded.mission`,
    user,
    date,
    mission,
  );
  const row = one<DayPlanRow>(db, "SELECT * FROM day_plans WHERE user_id=? AND date=?", user, date);
  if (!row) throw new Error("Saved day mission could not be loaded");
  return { userId: row.user_id, date: row.date, mission: row.mission };
}

export function createDayGoal(user: UserId, input: DayGoalInput): DayGoal | "limit" | null {
  const db = getDb();
  if (!ownsTrack(db, user, input.trackId ?? null)) return null;
  return tx(db, () => {
    const count = one<{ n: number }>(
      db,
      "SELECT COUNT(*) AS n FROM day_goals WHERE user_id=? AND date=?",
      user,
      input.date,
    );
    if ((count?.n ?? 0) >= 8) return "limit";
    const sort = count?.n ?? 0;
    const result = run(
      db,
      `INSERT INTO day_goals(user_id,date,title,track_id,sort,created_at)
       VALUES(?,?,?,?,?,?)`,
      user,
      input.date,
      input.title,
      input.trackId ?? null,
      sort,
      Date.now(),
    );
    const row = one<DayGoalRow>(
      db,
      "SELECT * FROM day_goals WHERE id=? AND user_id=?",
      Number(result.lastInsertRowid),
      user,
    );
    if (!row) throw new Error("Inserted day goal could not be loaded");
    return toDayGoal(row);
  });
}

export interface DayGoalPatch {
  title?: string;
  done?: boolean;
  trackId?: number | null;
  sort?: number;
}

export function getDayGoal(user: UserId, id: number): DayGoal | null {
  const row = one<DayGoalRow>(getDb(), "SELECT * FROM day_goals WHERE user_id=? AND id=?", user, id);
  return row ? toDayGoal(row) : null;
}

export function updateDayGoal(user: UserId, id: number, patch: DayGoalPatch): DayGoal | null {
  const db = getDb();
  if (patch.trackId !== undefined && !ownsTrack(db, user, patch.trackId)) return null;
  const set = buildSet(
    {
      title: patch.title,
      trackId: patch.trackId,
      sort: patch.sort,
      done: patch.done === undefined ? undefined : patch.done ? 1 : 0,
      doneAt: patch.done === undefined ? undefined : patch.done ? Date.now() : null,
    },
    { title: "title", trackId: "track_id", sort: "sort", done: "done", doneAt: "done_at" },
  );
  if (set.assignments) {
    const result = run(
      db,
      `UPDATE day_goals SET ${set.assignments} WHERE user_id=? AND id=?`,
      ...set.values,
      user,
      id,
    );
    if (result.changes === 0) return null;
  }
  return getDayGoal(user, id);
}

export function deleteDayGoal(user: UserId, id: number): boolean {
  return run(getDb(), "DELETE FROM day_goals WHERE user_id=? AND id=?", user, id).changes > 0;
}
