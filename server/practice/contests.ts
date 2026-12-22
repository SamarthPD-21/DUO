import { all, one, run, tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { safeUrl } from "@/server/links";
import type { Contest, Judge, Practice, UserId } from "@/shared/types";
import { fetchCodeChefContests, fetchCodeforcesContests, fetchLeetCodeContests } from "./judges/contests";
import type { JudgeFetcher, Wait } from "./judges/types";

const REFRESH_AFTER_MS = 60 * 60_000;
const SELECT = "SELECT id,platform,name,url,starts_at AS startsAt,duration_s AS durationS FROM contests";

function complete(contest: Omit<Contest, "going">): Contest {
  const plans = all<{ user_id: UserId }>(
    "SELECT user_id FROM contest_plans WHERE contest_id=? ORDER BY user_id",
    contest.id,
  );
  return { ...contest, url: safeUrl(contest.url) ?? "", going: plans.map((plan) => plan.user_id) };
}

/** Contests starting in [from, to). */
export function listContests(from: number, to: number): Contest[] {
  return all<Omit<Contest, "going">>(
    `${SELECT} WHERE starts_at>=? AND starts_at<? ORDER BY starts_at,id`,
    from,
    to,
  ).map(complete);
}

/** Contests someone plans to join that overlap [from, to). */
export function listPlannedContests(from: number, to: number): Contest[] {
  return all<Omit<Contest, "going">>(
    `${SELECT} WHERE id IN (SELECT contest_id FROM contest_plans) AND starts_at<?
       AND (starts_at>=? OR starts_at+duration_s*1000>?) ORDER BY starts_at,id`,
    to,
    from,
    from,
  ).map(complete);
}

function getContest(id: string): Contest | null {
  const contest = one<Omit<Contest, "going">>(`${SELECT} WHERE id=?`, id);
  return contest ? complete(contest) : null;
}

export function setContestPlan(user: UserId, id: string, going: boolean, now = Date.now()): Contest | null {
  return tx(() => {
    const contest = getContest(id);
    if (!contest) return null;
    if (going && contest.startsAt <= now) throw new AppError("conflict");
    run(
      going
        ? "INSERT OR IGNORE INTO contest_plans(user_id,contest_id) VALUES(?,?)"
        : "DELETE FROM contest_plans WHERE user_id=? AND contest_id=?",
      user,
      id,
    );
    return getContest(id);
  });
}

/** When each platform's contest list last loaded. */
export function listFeeds(): Practice["feeds"] {
  return all<Practice["feeds"][number]>(
    `SELECT platform,good_at AS goodAt,error FROM feeds
     ORDER BY CASE platform WHEN 'leetcode' THEN 0 WHEN 'codeforces' THEN 1 ELSE 2 END`,
  );
}

function storeContests(platform: Judge, contests: Omit<Contest, "going">[], now: number) {
  tx(() => {
    const current = run(
      "UPDATE feeds SET good_at=?,error=NULL WHERE platform=? AND attempted_at=?",
      now,
      platform,
      now,
    );
    if (!current.changes) return; // A newer refresh has taken over.
    for (const contest of contests) {
      run(
        `INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET platform=excluded.platform,name=excluded.name,url=excluded.url,
           starts_at=excluded.starts_at,duration_s=excluded.duration_s,fetched_at=excluded.fetched_at`,
        contest.id,
        contest.platform,
        contest.name,
        contest.url,
        contest.startsAt,
        contest.durationS,
        now,
      );
    }
  });
}

/** Reloads each platform's contest list, at most once an hour. A failed one keeps its old list. */
export async function refreshContests(fetcher: JudgeFetcher = fetch, now = Date.now(), wait?: Wait) {
  const loaders = {
    codeforces: () => fetchCodeforcesContests(fetcher, wait),
    leetcode: () => fetchLeetCodeContests(fetcher),
    codechef: () => fetchCodeChefContests(fetcher),
  };
  const refresh = async (platform: Judge) => {
    const claim = run(
      "UPDATE feeds SET attempted_at=? WHERE platform=? AND (attempted_at=0 OR attempted_at<=?)",
      now,
      platform,
      now - REFRESH_AFTER_MS,
    );
    if (!claim.changes) return;
    try {
      storeContests(platform, await loaders[platform](), now);
    } catch {
      run(
        "UPDATE feeds SET error='Contest refresh failed' WHERE platform=? AND attempted_at=?",
        platform,
        now,
      );
    }
  };
  await Promise.all((Object.keys(loaders) as Judge[]).map(refresh));
}
