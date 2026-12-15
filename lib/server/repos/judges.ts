import { getDb, one, all, run, tx } from "../db";
import { FieldConflict } from "../errors";
import type { U, J, Stats } from "../../types";

function getHandle(user: U, platform: J): string | null {
  const r = one<{ handle: string }>(
    getDb(),
    "SELECT handle FROM judge_handles WHERE user_id=? AND platform=?",
    user,
    platform,
  );
  return r?.handle ?? null;
}
/** Save handle changes and an optional daily target together: either everything is written or nothing. */
export function saveJudgeSettings(
  user: U,
  changes: Map<J, string>,
  target?: number,
  expected = new Map<J, string>(),
  now = Date.now(),
): void {
  tx(getDb(), () => {
    for (const [platform, handle] of expected) {
      if ((getHandle(user, platform) ?? "") !== handle) throw new FieldConflict(platform);
    }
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
