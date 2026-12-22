import { todayInZone } from "@/server/time";
import { one, all, run, tx } from "@/server/db";
import type { UserId, Judge } from "@/shared/types";
import type { JudgeSnapshot } from "@/server/practice/judges/types";

// Bookkeeping for judge refreshes: which handles to fetch, when each was last tried,
// and committing a fetched snapshot only if the handle and attempt are still current.

type JudgeHandleRow = { platform: Judge; handle: string; updatedAt: number };
export function listJudgeHandles(user: UserId): JudgeHandleRow[] {
  return all<{ platform: Judge; handle: string; updated_at: number }>(
    "SELECT platform,handle,updated_at FROM judge_handles WHERE user_id=?",
    user,
  ).map((r) => ({ platform: r.platform, handle: r.handle, updatedAt: r.updated_at }));
}
function getJudgeHandle(user: UserId, platform: Judge): JudgeHandleRow | null {
  const r = one<{ handle: string; updated_at: number }>(
    "SELECT handle,updated_at FROM judge_handles WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r ? { platform, handle: r.handle, updatedAt: r.updated_at } : null;
}
export function getJudgeLastAttempt(user: UserId, platform: Judge): number | null {
  const r = one<{ last_attempt_at: number }>(
    "SELECT last_attempt_at FROM judge_attempts WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r?.last_attempt_at ?? null;
}
export function getJudgeStatRow(user: UserId, platform: Judge): { fetched_at: number } | null {
  const r = one<{ fetched_at: number }>(
    "SELECT fetched_at FROM judge_stats WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r ?? null;
}
export function claimJudgeAttempt(user: UserId, item: JudgeHandleRow, now: number, floor: number): boolean {
  const { platform, updatedAt, handle } = item;
  return tx(() => {
    const current = getJudgeHandle(user, platform);
    if (current?.handle !== handle || current.updatedAt !== updatedAt) return false;
    const r = one<{ last_attempt_at: number }>(
      "SELECT last_attempt_at FROM judge_attempts WHERE user_id=? AND platform=?",
      user,
      platform,
    );
    if (r && now - r.last_attempt_at < floor) return false;
    run(
      `INSERT INTO judge_attempts(user_id,platform,last_attempt_at) VALUES(?,?,?)
 ON CONFLICT(user_id,platform) DO UPDATE SET last_attempt_at=excluded.last_attempt_at`,
      user,
      platform,
      now,
    );
    return true;
  });
}

export function commitAttempt(
  user: UserId,
  item: JudgeHandleRow,
  now: number,
  snapshot: JudgeSnapshot | null,
) {
  const { platform, handle, updatedAt } = item;
  tx(() => {
    const current = getJudgeHandle(user, platform);
    if (
      current?.handle !== handle ||
      current.updatedAt !== updatedAt ||
      getJudgeLastAttempt(user, platform) !== now
    )
      return;
    if (!snapshot) {
      run(
        `INSERT INTO judge_stats(user_id,platform,fetched_at,ok,error,solved)
 VALUES(?,?,?,0,'Refresh failed',0)
 ON CONFLICT(user_id,platform) DO UPDATE SET fetched_at=excluded.fetched_at,ok=0,error=excluded.error`,
        user,
        platform,
        now,
      );
      return;
    }
    const old = one<{ last_good_at: number | null; high_water: number | null }>(
      "SELECT last_good_at,high_water FROM judge_stats WHERE user_id=? AND platform=?",
      user,
      platform,
    );
    const high =
      platform === "codechef" ? Math.max(old?.high_water ?? 0, snapshot.solved) : (old?.high_water ?? null);
    run(
      `INSERT INTO judge_stats(user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,
        max_rating,rank_label,contests,last_good_at,high_water)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(user_id,platform) DO UPDATE SET fetched_at=excluded.fetched_at,ok=1,error=NULL,
   solved=excluded.solved,easy=excluded.easy,medium=excluded.medium,hard=excluded.hard,
   rating=excluded.rating,max_rating=excluded.max_rating,rank_label=excluded.rank_label,
   contests=excluded.contests,last_good_at=excluded.last_good_at,high_water=excluded.high_water`,
      user,
      platform,
      now,
      1,
      null,
      snapshot.solved,
      snapshot.easy,
      snapshot.medium,
      snapshot.hard,
      snapshot.rating,
      snapshot.maxRating,
      snapshot.rankLabel,
      snapshot.contests,
      now,
      high,
    );
    if (platform === "codechef" && old?.high_water != null) {
      for (let n = 1; n <= snapshot.solved - old.high_water; n++) {
        run(
          `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
 VALUES(?,?,?,'CodeChef problem',NULL,NULL,?,?)`,
          user,
          platform,
          `delta:${now}:${n}`,
          now,
          todayInZone(now),
        );
      }
    }
    for (const solve of snapshot.solves) {
      run(
        `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
 VALUES(?,?,?,?,?,?,?,?)
 ON CONFLICT(user_id,platform,problem_key) DO UPDATE SET solved_at=excluded.solved_at,date=excluded.date,
 title=excluded.title,url=excluded.url,difficulty=excluded.difficulty
 WHERE excluded.solved_at<judge_solves.solved_at`,
        user,
        platform,
        solve.key,
        solve.title,
        solve.url,
        solve.difficulty,
        solve.solvedAt,
        todayInZone(solve.solvedAt),
      );
    }
    if (platform === "codeforces")
      run(
        `UPDATE judge_stats SET solved=(
 SELECT count(*) FROM judge_solves WHERE user_id=? AND platform='codeforces')
 WHERE user_id=? AND platform='codeforces'`,
        user,
        user,
      );
  });
}
