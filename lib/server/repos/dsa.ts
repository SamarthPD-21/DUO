import { getDb, one, all } from "../db";
import type { U, Count, Solve } from "../../types";
import { safeUrl } from "../validate";
import type { J } from "../../types";

export function getTarget(user: U): number {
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

export function dailySolves(user: U, date: string): Count & { solves: Solve[] } {
  const db = getDb();
  const solves: Solve[] = [];
  const seen = new Set<string>();
  const accepted = all<Accepted>(
    db,
    `SELECT s.platform,s.problem_key,s.title,s.url,s.difficulty,s.solved_at,s.date
 FROM judge_solves s JOIN judge_handles h USING(user_id,platform)
 WHERE s.user_id=? AND s.solved_at>=h.updated_at`,
    user,
  );
  let estimated = 0,
    logged = 0;
  for (const row of accepted) {
    const { title, platform, difficulty } = row;
    const url = safeUrl(row.url);
    const delta = platform === "codechef" && row.problem_key.startsWith("delta:");
    seen.add(platform + ":" + row.problem_key);
    if (url) seen.add(canonical(url));
    if (row.date !== date) continue;
    if (delta) estimated++;
    solves.push({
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
    date,
  );
  let skip = estimated;
  for (const row of manual) {
    const url = safeUrl(row.url);
    if (url) {
      const key = canonical(url);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (row.solved_on !== date) continue;
    if (row.platform === "codechef" && skip > 0) {
      skip--;
      continue;
    }
    logged++;
    solves.push({
      title: row.title,
      platform: row.platform,
      url,
      difficulty: null,
      source: "logged",
      solvedAt: null,
    });
  }
  solves.sort(
    (a, b) => (b.solvedAt ?? -Infinity) - (a.solvedAt ?? -Infinity) || a.title.localeCompare(b.title),
  );
  return { target: getTarget(user), solved: solves.length, estimated, logged, solves };
}
export function countSolved(user: U, date: string): Count {
  const { target, solved, estimated, logged } = dailySolves(user, date);
  return { target, solved, estimated, logged };
}
