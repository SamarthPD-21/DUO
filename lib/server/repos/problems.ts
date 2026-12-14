import type {
  Judge,
  ProblemEntry,
  ProblemInput,
  ProblemPatch,
  UserId,
} from "../../types";
import { all, getDb, one, run, tx } from "../db";
import { shiftDate, todayInTz } from "../time";
import { canonicalProblemUrl } from "../dsa-solves";

interface ProblemRow {
  id: number;
  user_id: UserId;
  title: string;
  url: string;
  platform: Judge | "other";
  difficulty: ProblemEntry["difficulty"];
  topics: string;
  notes: string;
  solved_on: string;
  revisit_stage: number;
  revisit_on: string | null;
  created_at: number;
}

function mapProblem(row: ProblemRow): ProblemEntry {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    url: row.url,
    platform: row.platform,
    difficulty: row.difficulty,
    topics: row.topics ? row.topics.split(",") : [],
    notes: row.notes,
    solvedOn: row.solved_on,
    revisitStage: row.revisit_stage,
    revisitOn: row.revisit_on,
    createdAt: row.created_at,
  };
}

function topicText(topics: readonly string[] | undefined): string {
  return (topics ?? []).map((topic) => topic.trim().toLowerCase()).filter(Boolean).join(",");
}

export function listProblems(user: UserId, due = false, today = todayInTz()): ProblemEntry[] {
  const rows = due
    ? all<ProblemRow>(
        getDb(),
        `SELECT * FROM problem_log WHERE user_id=? AND revisit_on IS NOT NULL AND revisit_on<=?
         ORDER BY revisit_on,created_at,id`,
        user,
        today,
      )
    : all<ProblemRow>(
        getDb(),
        "SELECT * FROM problem_log WHERE user_id=? ORDER BY solved_on DESC,created_at DESC,id DESC",
        user,
      );
  return rows.map(mapProblem);
}

export function createProblem(user: UserId, input: ProblemInput, now = Date.now()): ProblemEntry {
  const result = run(
    getDb(),
    `INSERT INTO problem_log(
       user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,revisit_on,created_at
     ) VALUES(?,?,?,?,?,?,?,?,0,?,?)`,
    user,
    input.title,
    canonicalProblemUrl(input.url),
    input.platform,
    input.difficulty,
    topicText(input.topics),
    input.notes ?? "",
    input.solvedOn,
    shiftDate(input.solvedOn, 3),
    now,
  );
  const row = one<ProblemRow>(
    getDb(),
    "SELECT * FROM problem_log WHERE id=? AND user_id=?",
    Number(result.lastInsertRowid),
    user,
  );
  if (!row) throw new Error("Inserted problem could not be loaded");
  return mapProblem(row);
}

export function getProblem(user: UserId, id: number): ProblemEntry | null {
  const row = one<ProblemRow>(
    getDb(),
    "SELECT * FROM problem_log WHERE user_id=? AND id=?",
    user,
    id,
  );
  return row ? mapProblem(row) : null;
}

export function updateProblem(
  user: UserId,
  id: number,
  patch: ProblemPatch,
  today = todayInTz(),
): ProblemEntry | null {
  const db = getDb();
  return tx(db, () => {
    const row = one<ProblemRow>(
      db,
      "SELECT * FROM problem_log WHERE user_id=? AND id=?",
      user,
      id,
    );
    if (!row) return null;
    const fields = {
      title: patch.title ?? row.title,
      url: patch.url === undefined ? row.url : canonicalProblemUrl(patch.url),
      platform: patch.platform ?? row.platform,
      difficulty: patch.difficulty ?? row.difficulty,
      topics: patch.topics === undefined ? row.topics : topicText(patch.topics),
      notes: patch.notes ?? row.notes,
      solvedOn: patch.solvedOn ?? row.solved_on,
      revisitStage: row.revisit_stage,
      revisitOn: row.revisit_on,
    };
    if (patch.revise === "again") {
      fields.revisitStage = 0;
      fields.revisitOn = shiftDate(today, 3);
    } else if (patch.revise === "done" && fields.revisitStage < 3) {
      fields.revisitStage++;
      fields.revisitOn = fields.revisitStage === 3
        ? null
        : shiftDate(today, fields.revisitStage === 1 ? 7 : 21);
    }
    run(
      db,
      `UPDATE problem_log SET title=?,url=?,platform=?,difficulty=?,topics=?,notes=?,solved_on=?,
       revisit_stage=?,revisit_on=? WHERE user_id=? AND id=?`,
      fields.title,
      fields.url,
      fields.platform,
      fields.difficulty,
      fields.topics,
      fields.notes,
      fields.solvedOn,
      fields.revisitStage,
      fields.revisitOn,
      user,
      id,
    );
    return getProblem(user, id);
  });
}

export function deleteProblem(user: UserId, id: number): boolean {
  return run(getDb(), "DELETE FROM problem_log WHERE user_id=? AND id=?", user, id).changes > 0;
}
