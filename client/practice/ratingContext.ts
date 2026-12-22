import type { Judge, Solve, JudgeStats } from "@/shared/types";
import { formatZoneDateTime } from "./practiceFormat";

const SHORT: Record<Judge, string> = { leetcode: "LeetCode", codeforces: "CF", codechef: "CodeChef" };

/** The rating shown beside one solve: which row, the label, and a cached note after a failed sync. */
export type RatingNote = { solveIndex: number; label: string; cached: string | null };

/**
 * Finds the newest verified accept whose platform has a rating, and labels the caller's own
 * rating there, e.g. “Your CF rating 1142”. Estimated or logged solves never qualify. A judge
 * whose last sync failed is labelled with its last good time.
 */
export function ratingNote(solves: Solve[], judges: JudgeStats[], timeZone: string): RatingNote | null {
  let best: { index: number; judge: JudgeStats; at: number } | null = null;
  for (const [index, s] of solves.entries()) {
    if (s.source !== "accepted" || s.solvedAt === null || s.platform === "other") continue;
    const platform = s.platform;
    const judge = judges.find((j) => j.platform === platform && j.rating !== null);
    if (judge && (!best || s.solvedAt > best.at)) best = { index, judge, at: s.solvedAt };
  }
  if (!best) return null;
  const { index, judge } = best;
  return {
    solveIndex: index,
    label: `Your ${SHORT[judge.platform]} rating ${judge.rating}`,
    cached:
      judge.ok === false && judge.lastGoodAt
        ? `cached ${formatZoneDateTime(judge.lastGoodAt, timeZone)}`
        : null,
  };
}

/** Connected judges whose most recent sync failed, for a warning beside the daily count. */
export function failedSyncs(judges: JudgeStats[]): JudgeStats[] {
  return judges.filter((j) => j.ok === false);
}
