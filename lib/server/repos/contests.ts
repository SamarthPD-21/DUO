import { safeUrl } from "../validate";
import { getDb, one, all, run, tx } from "../db";
import type { U, J, Contest } from "../../types";
import {
  fetchCodeforcesContests,
  fetchCodeChefContests,
  fetchLeetCodeContests,
} from "../judges/contests";
import type { JudgeFetcher, Wait } from "../judges/types";

export function contestGoing(id: string): U[] {
  return all<{ user_id: U }>(
    getDb(),
    "SELECT user_id FROM contest_plans WHERE contest_id=? ORDER BY user_id",
    id,
  ).map((r) => r.user_id);
}
export function listContests(from: number, to: number): Contest[] {
  return all<{
    id: string;
    platform: J;
    name: string;
    url: string;
    starts_at: number;
    duration_s: number;
  }>(
    getDb(),
    `SELECT id,platform,name,url,starts_at,duration_s FROM contests WHERE starts_at>=? AND starts_at<?
      ORDER BY starts_at,id`,
    from,
    to,
  ).map((c) => ({
    id: c.id,
    platform: c.platform,
    name: c.name,
    url: safeUrl(c.url) ?? "",
    startsAt: c.starts_at,
    durationS: c.duration_s,
    going: contestGoing(c.id),
  }));
}
export function getContest(id: string): Contest | null {
  const c = one<{
    id: string;
    platform: J;
    name: string;
    url: string;
    starts_at: number;
    duration_s: number;
  }>(getDb(), "SELECT id,platform,name,url,starts_at,duration_s FROM contests WHERE id=?", id);
  return c
    ? {
        id: c.id,
        platform: c.platform,
        name: c.name,
        url: safeUrl(c.url) ?? "",
        startsAt: c.starts_at,
        durationS: c.duration_s,
        going: contestGoing(c.id),
      }
    : null;
}
export function setContestPlan(user: U, id: string, going: boolean, now = Date.now()): Contest | null {
  const db = getDb();
  return tx(db, () => {
    const c = getContest(id);
    if (!c) return null;
    if (going && c.startsAt <= now) throw new Error("conflict");
    if (going) run(db, "INSERT OR IGNORE INTO contest_plans(user_id,contest_id) VALUES(?,?)", user, id);
    else run(db, "DELETE FROM contest_plans WHERE user_id=? AND contest_id=?", user, id);
    return getContest(id);
  });
}

export async function syncContestFeeds(fetcher: JudgeFetcher = fetch, now = Date.now(), wait?: Wait) {
  const db = getDb();
  const loaders = {
    codeforces: () => fetchCodeforcesContests(fetcher, wait),
    leetcode: () => fetchLeetCodeContests(fetcher),
    codechef: () => fetchCodeChefContests(fetcher),
  };
  await Promise.all(
    Object.entries(loaders).map(async ([platform, load]) => {
      const claim = run(
        db,
        `UPDATE feeds SET attempted_at=? WHERE platform=? AND (attempted_at=0 OR attempted_at<=?)`,
        now,
        platform,
        now - 3600000,
      );
      if (!claim.changes) return;
      try {
        const contests = await load();
        tx(db, () => {
          const result = run(
            db,
            "UPDATE feeds SET good_at=?,error=NULL WHERE platform=? AND attempted_at=?",
            now,
            platform,
            now,
          );
          if (!result.changes) return;
          for (const c of contests)
            run(
              db,
              `INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at)
 VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET platform=excluded.platform,name=excluded.name,
 url=excluded.url,starts_at=excluded.starts_at,duration_s=excluded.duration_s,fetched_at=excluded.fetched_at`,
              c.id,
              c.platform,
              c.name,
              c.url,
              c.startsAt,
              c.durationS,
              now,
            );
        });
      } catch {
        run(
          db,
          "UPDATE feeds SET error='Contest refresh failed' WHERE platform=? AND attempted_at=?",
          platform,
          now,
        );
      }
    }),
  );
}
