import { all, one, run, tx } from "@/server/db";
import { AppError } from "@/server/errors";
import type { Judge, JudgeStats, UserId } from "@/shared/types";

type Handles = Partial<Record<Judge, string>>;

function getHandle(user: UserId, platform: Judge): string {
  return (
    one<{ handle: string }>("SELECT handle FROM judge_handles WHERE user_id=? AND platform=?", user, platform)
      ?.handle ?? ""
  );
}

/** Stats and solves belong to a handle, so they go when it changes. */
function setHandle(user: UserId, platform: Judge, handle: string, now: number): void {
  if (getHandle(user, platform) === handle) return;
  for (const table of ["judge_handles", "judge_stats", "judge_solves"]) {
    run(`DELETE FROM ${table} WHERE user_id=? AND platform=?`, user, platform);
  }
  if (!handle) return;
  run(
    "INSERT INTO judge_handles(user_id,platform,handle,updated_at) VALUES(?,?,?,?)",
    user,
    platform,
    handle,
    now,
  );
}

/** Saves handle changes and an optional daily target together, unless a handle differs from `expected`. */
export function saveJudgeSettings(user: UserId, handles: Handles, target?: number, expected: Handles = {}) {
  const now = Date.now();
  tx(() => {
    for (const [platform, handle] of Object.entries(expected) as [Judge, string][]) {
      if (getHandle(user, platform) !== handle) throw new AppError("conflict", { field: platform });
    }
    for (const [platform, handle] of Object.entries(handles) as [Judge, string][]) {
      setHandle(user, platform, handle, now);
    }
    if (target !== undefined) run("UPDATE people SET target=? WHERE id=?", target, user);
  });
}

type Row = Omit<JudgeStats, "ok"> & { ok: number | null };

/** The latest numbers for each connected judge; null until the first refresh. */
export function listJudgeStats(user: UserId): JudgeStats[] {
  return all<Row>(
    `SELECT h.platform,h.handle,s.ok,s.error,s.fetched_at AS fetchedAt,s.last_good_at AS lastGoodAt,s.solved,
       s.easy,s.medium,s.hard,s.rating,s.max_rating AS maxRating,s.rank_label AS rankLabel,s.contests
     FROM judge_handles h LEFT JOIN judge_stats s USING(user_id,platform)
     WHERE h.user_id=? ORDER BY h.platform`,
    user,
  ).map((row) => ({ ...row, ok: row.ok === null ? null : row.ok === 1 }));
}
