import { all, insert, one, run, tx, update } from "@/server/db";
import { AppError } from "@/server/errors";
import { safeUrl } from "@/server/links";
import { shiftDate, todayInZone } from "@/server/time";
import type { Page, Problem, ProblemInput, UserId } from "@/shared/types";

/** Days until the next review after each success. A problem reviewed at the last stage is learnt. */
const REVIEW_GAPS = [3, 7, 21];
const PAGE_SIZE = 30;

type Row = Omit<Problem, "topics"> & { topics: string };

const SELECT = `SELECT id,user_id AS userId,title,url,platform,difficulty,topics,notes,solved_on AS solvedOn,
  revisit_stage AS revisitStage,revisit_on AS revisitOn,created_at AS createdAt FROM problem_log`;

function fromRow(row: Row): Problem {
  return { ...row, url: safeUrl(row.url) ?? "", topics: row.topics ? row.topics.split(",") : [] };
}

function toColumns(input: Partial<ProblemInput>) {
  return {
    title: input.title,
    url: input.url,
    platform: input.platform,
    difficulty: input.difficulty,
    topics: input.topics?.join(","),
    notes: input.notes,
    solved_on: input.solvedOn,
  };
}

function getProblem(user: UserId, id: number): Problem | null {
  const row = one<Row>(`${SELECT} WHERE id=? AND user_id=?`, id, user);
  return row ? fromRow(row) : null;
}

/** The newest problems first, one page at a time. */
export function listProblems(user: UserId, before = Number.MAX_SAFE_INTEGER): Page<Problem> {
  const rows = all<Row>(
    `${SELECT} WHERE user_id=? AND id<? ORDER BY id DESC LIMIT ?`,
    user,
    before,
    PAGE_SIZE + 1,
  );
  const items = rows.slice(0, PAGE_SIZE).map(fromRow);
  return { items, next: rows.length > PAGE_SIZE ? items[PAGE_SIZE - 1].id : null };
}

export function listDueProblems(user: UserId, today: string): Problem[] {
  return all<Row>(`${SELECT} WHERE user_id=? AND revisit_on<=? ORDER BY revisit_on,id`, user, today).map(
    fromRow,
  );
}

/** Logging the same link twice on one day is a conflict, enforced by the database. */
export function createProblem(user: UserId, input: ProblemInput): Problem {
  const id = insert("problem_log", {
    ...toColumns(input),
    user_id: user,
    revisit_stage: 0,
    revisit_on: shiftDate(input.solvedOn, REVIEW_GAPS[0]),
    created_at: Date.now(),
  });
  return getProblem(user, id)!;
}

export function updateProblem(user: UserId, id: number, patch: Partial<ProblemInput>): Problem | null {
  return tx(() => {
    const before = getProblem(user, id);
    if (!before) return null;
    update("problem_log", id, toColumns(patch));
    // A corrected solve date starts the reviews again from that date.
    if (patch.solvedOn && patch.solvedOn !== before.solvedOn) {
      update("problem_log", id, { revisit_stage: 0, revisit_on: shiftDate(patch.solvedOn, REVIEW_GAPS[0]) });
    }
    return getProblem(user, id);
  });
}

/** `stage` is the one the caller saw, so reviewing twice from two screens counts once. */
export function reviewProblem(
  user: UserId,
  id: number,
  action: "done" | "again",
  stage: number,
  now = Date.now(),
): Problem | null {
  return tx(() => {
    const problem = getProblem(user, id);
    if (!problem) return null;
    if (problem.revisitStage !== stage) throw new AppError("conflict");
    const next = action === "again" ? 0 : Math.min(stage + 1, REVIEW_GAPS.length);
    update("problem_log", id, {
      revisit_stage: next,
      revisit_on: next < REVIEW_GAPS.length ? shiftDate(todayInZone(now), REVIEW_GAPS[next]) : null,
    });
    return getProblem(user, id);
  });
}

export function deleteProblem(user: UserId, id: number): boolean {
  return run("DELETE FROM problem_log WHERE id=? AND user_id=?", id, user).changes === 1;
}
