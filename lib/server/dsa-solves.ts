import type { Judge, UserId } from "../types";
import { all, getDb } from "./db";
import { shiftDate, todayInTz } from "./time";

export interface CountedDsaSolve {
  user_id: UserId;
  date: string;
  platform: Judge | "other";
  title: string;
  url: string | null;
  difficulty: string | null;
  solved_at: number;
}

export function canonicalProblemUrl(value: string): string {
  if (!value) return "";
  const url = new URL(value);
  url.hash = "";
  url.search = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.href;
}

interface ManualSolve extends CountedDsaSolve {
  id: number;
  solved_on: string;
  created_at: number;
}

export function normalizeProblemUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(canonicalProblemUrl(value));
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${url.hostname}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return null;
  }
}

export function listCountedDsaSolves(throughDate: string): CountedDsaSolve[] {
  const db = getDb();
  const judgeRows = all<CountedDsaSolve>(
    db,
    `SELECT js.user_id,js.date,js.platform,js.title,js.url,js.difficulty,js.solved_at
     FROM judge_solves js
     JOIN judge_handles jh ON jh.user_id=js.user_id AND jh.platform=js.platform
     WHERE js.solved_at>=jh.updated_at AND js.date<=?
     ORDER BY js.user_id,js.solved_at,js.platform,js.problem_key`,
    throughDate,
  );
  const manualRows = all<ManualSolve>(
    db,
    `SELECT id,user_id,solved_on,platform,title,url,difficulty,created_at,
       CAST(strftime('%s',solved_on || ' 00:00:00') AS INTEGER)*1000 AS solved_at,
       solved_on AS date
     FROM problem_log WHERE solved_on<=?
     ORDER BY user_id,created_at,id`,
    throughDate,
  );

  const seenUrls = new Map<UserId, Set<string>>([
    ["samu", new Set()],
    ["sansu", new Set()],
  ]);
  const dedupedJudges: CountedDsaSolve[] = [];
  for (const row of judgeRows) {
    const normalized = normalizeProblemUrl(row.url);
    const seen = seenUrls.get(row.user_id);
    if (normalized && seen?.has(normalized)) continue;
    if (normalized) seen?.add(normalized);
    dedupedJudges.push(row);
  }

  const countedManual: CountedDsaSolve[] = [];
  const manualCounts = new Map<string, number>();
  for (const row of manualRows) {
    const createdDate = todayInTz(new Date(row.created_at));
    if (
      createdDate > throughDate ||
      row.solved_on < shiftDate(createdDate, -1) ||
      row.solved_on > createdDate
    ) continue;
    const solvedDay = `${row.user_id}:${row.solved_on}`;
    if ((manualCounts.get(solvedDay) ?? 0) >= 10) continue;

    const normalized = normalizeProblemUrl(row.url);
    const seen = seenUrls.get(row.user_id);
    if (normalized && seen?.has(normalized)) continue;
    if (normalized) seen?.add(normalized);
    manualCounts.set(solvedDay, (manualCounts.get(solvedDay) ?? 0) + 1);
    countedManual.push(row);
  }

  return [...dedupedJudges, ...countedManual].sort(
    (left, right) =>
      left.user_id.localeCompare(right.user_id) ||
      left.date.localeCompare(right.date) ||
      left.solved_at - right.solved_at ||
      left.title.localeCompare(right.title),
  );
}
