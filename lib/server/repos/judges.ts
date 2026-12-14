import type { Judge, JudgeHandle, JudgeStats, UserId } from "../../types";
import { all, getDb, one, run, tx } from "../db";
import { todayInTz } from "../time";
import type { JudgeSnapshot } from "../judges/types";

interface HandleRow {
  user_id: UserId;
  platform: Judge;
  handle: string;
  updated_at: number;
}

interface StatsRow {
  user_id: UserId;
  platform: Judge;
  fetched_at: number;
  ok: number;
  error: string | null;
  solved: number;
  easy: number | null;
  medium: number | null;
  hard: number | null;
  rating: number | null;
  max_rating: number | null;
  rank_label: string | null;
  contests: number | null;
}
interface UserStatsRow extends Omit<StatsRow, "fetched_at" | "ok" | "error" | "solved"> {
  handle: string;
  fetched_at: number | null;
  ok: number | null;
  error: string | null;
  solved: number | null;
}

export function listJudgeHandles(user: UserId): JudgeHandle[] {
  return all<HandleRow>(
    getDb(),
    "SELECT user_id,platform,handle,updated_at FROM judge_handles WHERE user_id=? ORDER BY platform",
    user,
  ).map((row) => ({ platform: row.platform, handle: row.handle, updatedAt: row.updated_at }));
}

export function getJudgeHandle(user: UserId, platform: Judge): JudgeHandle | null {
  const row = one<HandleRow>(
    getDb(),
    "SELECT user_id,platform,handle,updated_at FROM judge_handles WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return row ? { platform: row.platform, handle: row.handle, updatedAt: row.updated_at } : null;
}

export function setJudgeHandles(user: UserId, handles: Partial<Record<Judge, string>>, now = Date.now()) {
  const db = getDb();
  return tx(db, () => {
    const platforms: readonly Judge[] = ["leetcode", "codeforces", "codechef"];
    for (const platform of platforms) {
      const handle = handles[platform];
      if (handle === undefined) continue;
      const current = getJudgeHandle(user, platform);
      if (current?.handle === handle) continue;
      if (!handle) {
        run(db, "DELETE FROM judge_handles WHERE user_id=? AND platform=?", user, platform);
      } else {
        run(
          db,
          `INSERT INTO judge_handles(user_id,platform,handle,updated_at) VALUES(?,?,?,?)
           ON CONFLICT(user_id,platform) DO UPDATE SET handle=excluded.handle,updated_at=excluded.updated_at`,
          user,
          platform,
          handle,
          now,
        );
      }
      run(db, "DELETE FROM judge_stats WHERE user_id=? AND platform=?", user, platform);
      run(db, "DELETE FROM judge_solves WHERE user_id=? AND platform=?", user, platform);
    }
    return listJudgeHandles(user);
  });
}

export function getJudgeStats(user: UserId): JudgeStats[] {
  const handles = new Map(listJudgeHandles(user).map((row) => [row.platform, row.handle]));
  return all<StatsRow>(
    getDb(),
    `SELECT user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,rank_label,contests
     FROM judge_stats WHERE user_id=? ORDER BY platform`,
    user,
  ).map((row) => ({
    platform: row.platform,
    handle: handles.get(row.platform) ?? "",
    ok: row.ok === 1,
    error: row.error,
    fetchedAt: row.fetched_at,
    solved: row.solved,
    easy: row.easy,
    medium: row.medium,
    hard: row.hard,
    rating: row.rating,
    maxRating: row.max_rating,
    rankLabel: row.rank_label,
    contests: row.contests,
  }));
}

export function getAllJudgeStats(): Record<UserId, JudgeStats[]> {
  const rows = all<UserStatsRow>(
    getDb(),
    `SELECT h.user_id,h.platform,h.handle,s.fetched_at,s.ok,s.error,s.solved,s.easy,s.medium,s.hard,
       s.rating,s.max_rating,s.rank_label,s.contests
     FROM judge_handles h
     LEFT JOIN judge_stats s ON s.user_id=h.user_id AND s.platform=h.platform
     ORDER BY h.user_id,h.platform`,
  );
  const output: Record<UserId, JudgeStats[]> = { samu: [], sansu: [] };
  for (const row of rows) {
    output[row.user_id].push({
      platform: row.platform,
      handle: row.handle,
      ok: row.ok === 1,
      error: row.error,
      fetchedAt: row.fetched_at,
      solved: row.solved ?? 0,
      easy: row.easy,
      medium: row.medium,
      hard: row.hard,
      rating: row.rating,
      maxRating: row.max_rating,
      rankLabel: row.rank_label,
      contests: row.contests,
    });
  }
  return output;
}

export function getJudgeStatRow(user: UserId, platform: Judge): StatsRow | null {
  return one<StatsRow>(
    getDb(),
    "SELECT * FROM judge_stats WHERE user_id=? AND platform=?",
    user,
    platform,
  ) ?? null;
}

export function getJudgeLastAttempt(user: UserId, platform: Judge): number | null {
  return one<{ last_attempt_at: number }>(
    getDb(),
    "SELECT last_attempt_at FROM judge_attempts WHERE user_id=? AND platform=?",
    user,
    platform,
  )?.last_attempt_at ?? null;
}

export function claimJudgeAttempt(
  user: UserId,
  platform: Judge,
  attemptedAt: number,
  floorMs: number,
): boolean {
  const db = getDb();
  return tx(db, () => {
    const previous = getJudgeLastAttempt(user, platform);
    if (previous !== null && attemptedAt - previous < floorMs) return false;
    run(
      db,
      `INSERT INTO judge_attempts(user_id,platform,last_attempt_at) VALUES(?,?,?)
       ON CONFLICT(user_id,platform) DO UPDATE SET last_attempt_at=excluded.last_attempt_at`,
      user,
      platform,
      attemptedAt,
    );
    return true;
  });
}

export function saveJudgeSnapshot(
  user: UserId,
  platform: Judge,
  snapshot: JudgeSnapshot,
  fetchedAt = Date.now(),
): void {
  const db = getDb();
  tx(db, () => {
    const previous = getJudgeStatRow(user, platform);
    run(
      db,
      `INSERT INTO judge_stats(
         user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,rank_label,contests
       ) VALUES(?,?,?,1,NULL,?,?,?,?,?,?,?,?)
       ON CONFLICT(user_id,platform) DO UPDATE SET
         fetched_at=excluded.fetched_at,ok=1,error=NULL,solved=excluded.solved,easy=excluded.easy,
         medium=excluded.medium,hard=excluded.hard,rating=excluded.rating,max_rating=excluded.max_rating,
         rank_label=excluded.rank_label,contests=excluded.contests`,
      user,
      platform,
      fetchedAt,
      snapshot.solved,
      snapshot.easy,
      snapshot.medium,
      snapshot.hard,
      snapshot.rating,
      snapshot.maxRating,
      snapshot.rankLabel?.slice(0, 80) ?? null,
      snapshot.contests,
    );
    if (platform === "codechef" && previous && (previous.ok === 1 || previous.solved > 0)) {
      const delta = Math.min(10, Math.max(0, snapshot.solved - previous.solved));
      for (let index = 0; index < delta; index++) {
        const key = `delta:${fetchedAt}:${index + 1}`;
        run(
          db,
          `INSERT OR IGNORE INTO judge_solves(
             user_id,platform,problem_key,title,url,difficulty,solved_at,date
           ) VALUES(?,'codechef',?,'CodeChef problem',NULL,NULL,?,?)`,
          user,
          key,
          fetchedAt,
          todayInTz(new Date(fetchedAt)),
        );
      }
    }
    const dateFor = (timestamp: number) => todayInTz(new Date(timestamp));
    for (const solve of snapshot.solves) {
      run(
        db,
        `INSERT OR IGNORE INTO judge_solves(
           user_id,platform,problem_key,title,url,difficulty,solved_at,date
         ) VALUES(?,?,?,?,?,?,?,?)`,
        user,
        platform,
        solve.key,
        solve.title,
        solve.url,
        solve.difficulty,
        solve.solvedAt,
        dateFor(solve.solvedAt),
      );
    }
  });
}

export function saveJudgeFailure(user: UserId, platform: Judge, message: string, fetchedAt = Date.now()): void {
  run(
    getDb(),
    `INSERT INTO judge_stats(user_id,platform,fetched_at,ok,error,solved)
     VALUES(?,?,?,0,?,0)
     ON CONFLICT(user_id,platform) DO UPDATE SET fetched_at=excluded.fetched_at,ok=0,error=excluded.error`,
    user,
    platform,
    fetchedAt,
    message.slice(0, 500),
  );
}
