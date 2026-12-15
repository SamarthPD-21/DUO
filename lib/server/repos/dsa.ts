import { getDb, one, all } from "../db";
import type { U, Count, DayCount, Solve } from "../../types";
import { safeUrl } from "../validate";
import type { J } from "../../types";

function getTarget(user: U): number {
  const r = one<{ target: number }>(getDb(), "SELECT target FROM people WHERE id=?", user);
  return r?.target ?? 3;
}
export function setTarget(user: U, target: number): number {
  getDb().prepare("UPDATE people SET target=? WHERE id=?").run(target, user);
  return target;
}

function canonical(value: string) {
  const link = new URL(value);
  const host = link.hostname.replace(/^www\./, "");
  const path = link.pathname.replace(/\/+$/, "");
  if (host === "codeforces.com") {
    const cf = path.match(/^\/(?:problemset\/problem\/(\d+)\/|contest\/(\d+)\/problem\/)([^/]+)/);
    if (cf) return "codeforces:" + (cf[1] ?? cf[2]) + cf[3];
  }
  const problem = path.match(/\/problems\/([^/]+)/)?.[1];
  if (problem && host === "leetcode.com") return "leetcode:" + problem;
  if (problem && host === "codechef.com") return "codechef:" + problem;
  return host + path;
}
type Accepted = {
  platform: J;
  problem_key: string;
  title: string;
  url: string | null;
  difficulty: string | null;
  solved_at: number;
  date: string;
};
type Manual = { platform: Solve["platform"]; title: string; url: string; solved_on: string };

type Bucket = Count & { solves: Solve[] };

/**
 * One pass over a person's accepted judge solves and manual logs up to `through`, counted into a
 * bucket per date in `[from, through]`. URL deduplication runs across every date in order, handle
 * cutoffs drop solves from before a handle was set, and a CodeChef estimate absorbs a manual
 * CodeChef log on the same day. Every daily count and the history read share this scan.
 */
function scanSolves(user: U, from: string, through: string): Map<string, Bucket> {
  const db = getDb();
  const target = getTarget(user);
  const buckets = new Map<string, Bucket>();
  const bucket = (date: string) => {
    let b = buckets.get(date);
    if (!b) {
      b = { target, solved: 0, estimated: 0, logged: 0, solves: [] };
      buckets.set(date, b);
    }
    return b;
  };
  const inRange = (date: string) => date >= from && date <= through;
  const seen = new Set<string>();
  const accepted = all<Accepted>(
    db,
    `SELECT s.platform,s.problem_key,s.title,s.url,s.difficulty,s.solved_at,s.date
 FROM judge_solves s JOIN judge_handles h USING(user_id,platform)
 WHERE s.user_id=? AND s.solved_at>=h.updated_at`,
    user,
  );
  for (const row of accepted) {
    const { title, platform, difficulty } = row;
    const url = safeUrl(row.url);
    const delta = platform === "codechef" && row.problem_key.startsWith("delta:");
    seen.add(platform + ":" + row.problem_key);
    if (url) seen.add(canonical(url));
    if (!inRange(row.date)) continue;
    const b = bucket(row.date);
    if (delta) b.estimated++;
    b.solves.push({
      title,
      platform,
      difficulty,
      url,
      source: delta ? "estimated" : "accepted",
      solvedAt: row.solved_at,
    });
  }
  const manual = all<Manual>(
    db,
    `SELECT platform,title,url,solved_on FROM problem_log
 WHERE user_id=? AND solved_on<=? ORDER BY solved_on,id`,
    user,
    through,
  );
  // Manual CodeChef logs each day that an estimate already covers.
  const skip = new Map<string, number>();
  for (const row of manual) {
    const url = safeUrl(row.url);
    if (url) {
      const key = canonical(url);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (!inRange(row.solved_on)) continue;
    const b = bucket(row.solved_on);
    if (row.platform === "codechef") {
      const left = skip.get(row.solved_on) ?? b.estimated;
      skip.set(row.solved_on, Math.max(0, left - 1));
      if (left > 0) continue;
    }
    b.logged++;
    b.solves.push({
      title: row.title,
      platform: row.platform,
      url,
      difficulty: null,
      source: "logged",
      solvedAt: null,
    });
  }
  for (const b of buckets.values()) b.solved = b.solves.length;
  return buckets;
}

export function dailySolves(user: U, date: string): Bucket {
  const b = scanSolves(user, date, date).get(date) ?? {
    target: getTarget(user),
    solved: 0,
    estimated: 0,
    logged: 0,
    solves: [],
  };
  b.solves.sort(
    (x, y) => (y.solvedAt ?? -Infinity) - (x.solvedAt ?? -Infinity) || x.title.localeCompare(y.title),
  );
  return b;
}
export function countSolved(user: U, date: string): Count {
  const { target, solved, estimated, logged } = dailySolves(user, date);
  return { target, solved, estimated, logged };
}
/** Counted solves for each of the given dates (oldest first), with no titles or links. */
export function solveHistory(user: U, dates: string[]): DayCount[] {
  if (dates.length === 0) return [];
  const buckets = scanSolves(user, dates[0], dates[dates.length - 1]);
  return dates.map((date) => {
    const b = buckets.get(date);
    return { solved: b?.solved ?? 0, estimated: b?.estimated ?? 0, logged: b?.logged ?? 0 };
  });
}
