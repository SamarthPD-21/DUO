import type { Contest, Judge, UserId } from "../../types";
import { all, getDb, one, run, tx } from "../db";
import {
  fetchCodeChefContests,
  fetchCodeforcesContests,
  fetchLeetCodeContests,
} from "../judges/contests";
import type { JudgeFetcher } from "../judges/types";

interface ContestRow {
  id: string;
  platform: Judge;
  name: string;
  url: string;
  starts_at: number;
  duration_s: number;
  fetched_at: number;
}

const FETCH_KEY = "contests_fetched_at";
const BACKOFF_KEY = "contests_refresh_backoff_at";
const REFRESH_INTERVAL_MS = 60 * 60_000;
const FAILURE_BACKOFF_MS = 5 * 60_000;

export async function refreshContestsIfStale(
  now = Date.now(),
  fetcher: JudgeFetcher = fetch,
): Promise<void> {
  const db = getDb();
  const previous = one<{ value: string }>(db, "SELECT value FROM app_meta WHERE key=?", FETCH_KEY);
  if (previous && now - Number(previous.value) < REFRESH_INTERVAL_MS) return;
  const backoff = one<{ value: string }>(db, "SELECT value FROM app_meta WHERE key=?", BACKOFF_KEY);
  if (backoff && now - Number(backoff.value) < FAILURE_BACKOFF_MS) return;
  run(
    db,
    `INSERT INTO app_meta(key,value) VALUES(?,?)
     ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
    BACKOFF_KEY,
    String(now),
  );
  const fetchers: Record<Judge, () => Promise<Contest[]>> = {
    codeforces: () => fetchCodeforcesContests(fetcher),
    codechef: () => fetchCodeChefContests(fetcher),
    leetcode: () => fetchLeetCodeContests(fetcher),
  };
  const results = await Promise.all((Object.keys(fetchers) as Judge[]).map(async (platform) => {
    try {
      const contests = await fetchers[platform]();
      tx(db, () => {
        if (contests.length === 0) {
          run(db, "DELETE FROM contests WHERE platform=?", platform);
        } else {
          const placeholders = contests.map(() => "?").join(",");
          run(
            db,
            `DELETE FROM contests WHERE platform=? AND id NOT IN (${placeholders})`,
            platform,
            ...contests.map((contest) => contest.id),
          );
        }
        for (const contest of contests) {
          run(
            db,
            `INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at)
             VALUES(?,?,?,?,?,?,?)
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
      return true;
    } catch (error) {
      console.error(`Contest refresh failed for ${platform}`, error);
      return false;
    }
  }));
  if (results.every(Boolean)) {
    run(
      db,
      `INSERT INTO app_meta(key,value) VALUES(?,?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      FETCH_KEY,
      String(now),
    );
    run(db, "DELETE FROM app_meta WHERE key=?", BACKOFF_KEY);
  } else {
    run(
      db,
      `INSERT INTO app_meta(key,value) VALUES(?,?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      BACKOFF_KEY,
      String(now),
    );
  }
}

export async function waitForContestRefresh(
  refresh: Promise<void>,
  timeoutMs = 1_500,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      refresh,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } catch (error) {
    console.error("Contest refresh failed while serving cached plan data", error);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function listContests(
  startAt: number,
  endAt: number,
): Contest[] {
  const db = getDb();
  const rows = all<ContestRow>(
    db,
    `SELECT id,platform,name,url,starts_at,duration_s,fetched_at
     FROM contests WHERE starts_at>=? AND starts_at<? ORDER BY starts_at,id LIMIT 12`,
    startAt,
    endAt,
  );
  const plans = all<{ contest_id: string; user_id: UserId }>(
    db,
    `SELECT cp.contest_id,cp.user_id FROM contest_plans cp
     JOIN contests c ON c.id=cp.contest_id
     WHERE c.starts_at>=? AND c.starts_at<?`,
    startAt,
    endAt,
  );
  const goingByContest = new Map<string, UserId[]>();
  for (const row of plans) {
    const going = goingByContest.get(row.contest_id) ?? [];
    going.push(row.user_id);
    goingByContest.set(row.contest_id, going);
  }
  return rows.map((row) => ({
    id: row.id,
    platform: row.platform,
    name: row.name,
    url: row.url,
    startsAt: row.starts_at,
    durationS: row.duration_s,
    going: goingByContest.get(row.id) ?? [],
  }));
}

export function setContestPlan(user: UserId, contestId: string, going: boolean): boolean {
  const db = getDb();
  return tx(db, () => {
    const exists = one<{ id: string }>(db, "SELECT id FROM contests WHERE id=?", contestId);
    if (!exists) return false;
    if (going) {
      run(
        db,
        "INSERT OR IGNORE INTO contest_plans(user_id,contest_id) VALUES(?,?)",
        user,
        contestId,
      );
    } else {
      run(db, "DELETE FROM contest_plans WHERE user_id=? AND contest_id=?", user, contestId);
    }
    return true;
  });
}

export function contestPlanUsers(contestId: string): UserId[] {
  return all<{ user_id: UserId }>(
    getDb(),
    "SELECT user_id FROM contest_plans WHERE contest_id=? ORDER BY user_id",
    contestId,
  ).map((row) => row.user_id);
}
