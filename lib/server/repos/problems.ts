import { todayInTz, shiftDate } from "../time";
import { safeUrl } from "../validate";
import { getDb, one, all, run, tx } from "../db";
import type { U, Problem, ProblemIn, Page } from "../../types";
type Row = {
  id: number;
  user_id: U;
  title: string;
  url: string;
  platform: "leetcode" | "codeforces" | "codechef" | "other";
  difficulty: "easy" | "medium" | "hard" | "unknown";
  topics: string;
  notes: string;
  solved_on: string;
  revisit_stage: number;
  revisit_on: string | null;
  created_at: number;
};
function map(r: Row): Problem {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    url: safeUrl(r.url) ?? "",
    platform: r.platform,
    difficulty: r.difficulty,
    topics: r.topics ? r.topics.split(",").filter(Boolean) : [],
    notes: r.notes,
    solvedOn: r.solved_on,
    revisitStage: r.revisit_stage,
    revisitOn: r.revisit_on,
    createdAt: r.created_at,
  };
}
export function getProblem(user: U, id: number): Problem | null {
  const r = one<Row>(getDb(), "SELECT * FROM problem_log WHERE id=? AND user_id=?", id, user);
  return r ? map(r) : null;
}
export function listProblems(user: U, before?: number): Page<Problem> {
  const params: (string | number)[] = [user];
  let sql = "SELECT * FROM problem_log WHERE user_id=?";
  if (before !== undefined) {
    sql += " AND id<?";
    params.push(before);
  }
  sql += " ORDER BY id DESC LIMIT 31";
  const rows = all<Row>(getDb(), sql, ...params);
  const items = rows.slice(0, 30).map(map);
  return { items, next: rows.length > 30 ? (items.at(-1)?.id ?? null) : null };
}
export function listDueProblems(user: U, before: string): Problem[] {
  return all<Row>(
    getDb(),
    "SELECT * FROM problem_log WHERE user_id=? AND revisit_on IS NOT NULL AND revisit_on<=? ORDER BY revisit_on,id",
    user,
    before,
  ).map(map);
}
export function createProblem(user: U, input: ProblemIn): Problem | null {
  const db = getDb();
  if (
    input.url &&
    one(
      db,
      "SELECT 1 FROM problem_log WHERE user_id=? AND url=? AND solved_on=?",
      user,
      input.url,
      input.solvedOn,
    )
  )
    return null;
  const r = run(
    db,
    `INSERT INTO problem_log(user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,
      revisit_on,created_at) VALUES(?,?,?,?,?,?,?,?,0,?,?)`,
    user,
    input.title,
    input.url,
    input.platform,
    input.difficulty,
    input.topics.join(","),
    input.notes,
    input.solvedOn,
    shiftDate(input.solvedOn, 3),
    Date.now(),
  );
  return getProblem(user, Number(r.lastInsertRowid));
}
export function updateProblem(user: U, id: number, patch: Partial<ProblemIn>): Problem | null {
  const db = getDb();
  return tx(db, () => {
    const before = one<Row>(db, "SELECT * FROM problem_log WHERE id=? AND user_id=?", id, user);
    if (!before) return null;
    const fields: Record<string, unknown> = {
      title: patch.title,
      url: patch.url,
      platform: patch.platform,
      difficulty: patch.difficulty,
      topics: patch.topics?.join(","),
      notes: patch.notes,
      solved_on: patch.solvedOn,
    };
    const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (entries.length)
      run(
        db,
        `UPDATE problem_log SET ${entries.map(([k]) => `${k}=?`).join(",")} WHERE id=? AND user_id=?`,
        ...entries.map(([, v]) => v as string | number),
        id,
        user,
      );
    if (patch.solvedOn !== undefined && patch.solvedOn !== before.solved_on)
      run(
        db,
        "UPDATE problem_log SET revisit_stage=0,revisit_on=? WHERE id=? AND user_id=?",
        shiftDate(patch.solvedOn, 3),
        id,
        user,
      );
    return getProblem(user, id);
  });
}
export function reviewProblem(
  user: U,
  id: number,
  action: "done" | "again",
  stage: number,
  now = Date.now(),
  timeZone = process.env.DUO_TZ || "Asia/Kolkata",
): Problem | null {
  const db = getDb();
  return tx(db, () => {
    const r = one<Row>(db, "SELECT * FROM problem_log WHERE id=? AND user_id=?", id, user);
    if (!r) throw new Error("missing");
    if (r.revisit_stage !== stage) return null;
    let nextStage = r.revisit_stage;
    let due: string | null = null;
    const today = todayInTz(new Date(now), timeZone);
    if (action === "again") {
      nextStage = 0;
      due = shiftDate(today, 3);
    } else if (r.revisit_stage === 0) {
      nextStage = 1;
      due = shiftDate(today, 7);
    } else if (r.revisit_stage === 1) {
      nextStage = 2;
      due = shiftDate(today, 21);
    } else {
      nextStage = 3;
      due = null;
    }
    const result = run(
      db,
      "UPDATE problem_log SET revisit_stage=?,revisit_on=? WHERE id=? AND user_id=? AND revisit_stage=?",
      nextStage,
      due,
      id,
      user,
      stage,
    );
    if (Number(result.changes) !== 1) return null;
    return getProblem(user, id);
  });
}
export function deleteProblem(user: U, id: number): boolean {
  if (!getProblem(user, id)) return false;
  run(getDb(), "DELETE FROM problem_log WHERE id=? AND user_id=?", id, user);
  return true;
}
