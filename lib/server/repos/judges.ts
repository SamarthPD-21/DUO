import { todayInTz } from "../time";
import { getDb, one, all, run, tx } from "../db";
import type { U, J, Stats } from "../../types";
import type { JudgeSnapshot } from "../judges/types";
export function getHandle(user: U, platform: J): string | null {
  const r = one<{ handle: string }>(
    getDb(),
    "SELECT handle FROM judge_handles WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r?.handle ?? null;
}
export function setHandles(user: U, changes: Map<J, string>, now = Date.now()): void {
  tx(getDb(), () => writeHandles(user, changes, now));
}
/** Save handle changes and an optional daily target together: either everything is written or nothing. */
export function saveJudgeSettings(
  user: U,
  changes: Map<J, string>,
  target?: number,
  now = Date.now(),
): void {
  tx(getDb(), () => {
    writeHandles(user, changes, now);
    if (target !== undefined) run(getDb(), "UPDATE people SET target=? WHERE id=?", target, user);
  });
}
function writeHandles(user: U, changes: Map<J, string>, now: number): void {
  for (const [platform, handle] of changes) {
    const old = getHandle(user, platform);
    if (old === handle) continue;
    if (!handle)
      run(getDb(), "DELETE FROM judge_handles WHERE user_id=? AND platform=?", user, platform);
    else
      run(
        getDb(),
        `INSERT INTO judge_handles(user_id,platform,handle,updated_at) VALUES(?,?,?,?)
 ON CONFLICT(user_id,platform) DO UPDATE SET handle=excluded.handle,updated_at=excluded.updated_at`,
        user,
        platform,
        handle,
        now,
      );
    run(getDb(), "DELETE FROM judge_stats WHERE user_id=? AND platform=?", user, platform);
    run(getDb(), "DELETE FROM judge_solves WHERE user_id=? AND platform=?", user, platform);
  }
}
export function listJudgeStats(user: U): Stats[] {
  return all<{ platform: J; handle: string }>(
    getDb(),
    "SELECT platform,handle FROM judge_handles WHERE user_id=?",
    user,
  ).map((h) => {
    const s = one<{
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
      last_good_at: number | null;
    }>(getDb(), "SELECT * FROM judge_stats WHERE user_id=? AND platform=?", user, h.platform);
    return {
      platform: h.platform,
      handle: h.handle,
      ok: s ? s.ok === 1 : null,
      error: s?.error ?? null,
      fetchedAt: s?.fetched_at ?? null,
      lastGoodAt: s?.last_good_at ?? null,
      solved: s?.solved ?? null,
      easy: s?.easy ?? null,
      medium: s?.medium ?? null,
      hard: s?.hard ?? null,
      rating: s?.rating ?? null,
      maxRating: s?.max_rating ?? null,
      rankLabel: s?.rank_label ?? null,
      contests: s?.contests ?? null,
    };
  });
}

export type JudgeHandleRow = { platform: J; handle: string; updatedAt: number };
export function listJudgeHandles(user: U): JudgeHandleRow[] {
  return all<{ platform: J; handle: string; updated_at: number }>(
    getDb(),
    "SELECT platform,handle,updated_at FROM judge_handles WHERE user_id=?",
    user,
  ).map((r) => ({ platform: r.platform, handle: r.handle, updatedAt: r.updated_at }));
}
export function getJudgeHandle(user: U, platform: J): JudgeHandleRow | null {
  const r = one<{ handle: string; updated_at: number }>(
    getDb(),
    "SELECT handle,updated_at FROM judge_handles WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r ? { platform, handle: r.handle, updatedAt: r.updated_at } : null;
}
export function getJudgeLastAttempt(user: U, platform: J): number | null {
  const r = one<{ last_attempt_at: number }>(
    getDb(),
    "SELECT last_attempt_at FROM judge_attempts WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r?.last_attempt_at ?? null;
}
export function getJudgeStatRow(user: U, platform: J): { fetched_at: number } | null {
  const r = one<{ fetched_at: number }>(
    getDb(),
    "SELECT fetched_at FROM judge_stats WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r ?? null;
}
export function claimJudgeAttempt(user: U, item: JudgeHandleRow, now: number, floor: number): boolean {
  const { platform, updatedAt, handle } = item;
  const db = getDb();
  return tx(db, () => {
    const current = getJudgeHandle(user, platform);
    if (current?.handle !== handle || current.updatedAt !== updatedAt) return false;
    const r = one<{ last_attempt_at: number }>(
      db,
      "SELECT last_attempt_at FROM judge_attempts WHERE user_id=? AND platform=?",
      user,
      platform,
    );
    if (r && now - r.last_attempt_at < floor) return false;
    run(
      db,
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
  user: U,
  item: JudgeHandleRow,
  now: number,
  snapshot: JudgeSnapshot | null,
) {
  const { platform, handle, updatedAt } = item;
  const db = getDb();
  tx(db, () => {
    const current = getJudgeHandle(user, platform);
    if (
      current?.handle !== handle ||
      current.updatedAt !== updatedAt ||
      getJudgeLastAttempt(user, platform) !== now
    )
      return;
    if (!snapshot) {
      run(
        db,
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
      db,
      "SELECT last_good_at,high_water FROM judge_stats WHERE user_id=? AND platform=?",
      user,
      platform,
    );
    const high =
      platform === "codechef"
        ? Math.max(old?.high_water ?? 0, snapshot.solved)
        : (old?.high_water ?? null);
    run(
      db,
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
          db,
          `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
 VALUES(?,?,?,'CodeChef problem',NULL,NULL,?,?)`,
          user,
          platform,
          `delta:${now}:${n}`,
          now,
          todayInTz(new Date(now)),
        );
      }
    }
    for (const solve of snapshot.solves) {
      run(
        db,
        `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
 VALUES(?,?,?,?,?,?,?,?)
 ON CONFLICT(user_id,platform,problem_key) DO UPDATE SET solved_at=excluded.solved_at,date=excluded.date,
 title=excluded.title,url=excluded.url,difficulty=excluded.difficulty WHERE excluded.solved_at<judge_solves.solved_at`,
        user,
        platform,
        solve.key,
        solve.title,
        solve.url,
        solve.difficulty,
        solve.solvedAt,
        todayInTz(new Date(solve.solvedAt)),
      );
    }
    if (platform === "codeforces")
      run(
        db,
        `UPDATE judge_stats SET solved=(
 SELECT count(*) FROM judge_solves WHERE user_id=? AND platform='codeforces')
 WHERE user_id=? AND platform='codeforces'`,
        user,
        user,
      );
  });
}
