import { partnerOf } from "@/server/people";
import type { Judge, UserId } from "@/shared/types";
import { fetchCodeChef } from "./codechef";
import { fetchCodeforces } from "./codeforces";
import { fetchLeetCode } from "./leetcode";
import type { JudgeFetcher, JudgeSnapshot, Wait } from "./types";
import {
  getJudgeLastAttempt,
  getJudgeStatRow,
  claimJudgeAttempt,
  listJudgeHandles,
  commitAttempt,
} from "@/server/practice/judge-attempts";
import { refreshContests } from "@/server/practice/contests";

const STALE_AFTER_MS = 20 * 60_000;
const FORCE_FLOOR_MS = 60_000;
const inFlight = new Map<UserId, Promise<SyncResult>>();

interface SyncOptions {
  force?: boolean;
  fetcher?: JudgeFetcher;
  now?: number;
  wait?: Wait;
}

interface SyncResult {
  rateLimited: boolean;
  refreshed: Judge[];
}

type SnapshotFetcher = (handle: string, fetcher: JudgeFetcher, wait: Wait) => Promise<JudgeSnapshot>;
const fetchByPlatform: Record<Judge, SnapshotFetcher> = {
  leetcode: (handle, fetcher) => fetchLeetCode(handle, fetcher),
  codeforces: (handle, fetcher, wait) => fetchCodeforces(handle, fetcher, wait),
  codechef: (handle, fetcher) => fetchCodeChef(handle, fetcher),
};

function needsRefresh(user: UserId, platform: Judge, updatedAt: number, now: number, force: boolean) {
  const lastAttemptAt = getJudgeLastAttempt(user, platform);
  if (lastAttemptAt !== null && now - lastAttemptAt < FORCE_FLOOR_MS) return false;
  const stats = getJudgeStatRow(user, platform);
  const fetchedAt = stats?.fetched_at ?? 0;
  if (fetchedAt < updatedAt) return true;
  return force ? now - fetchedAt >= FORCE_FLOOR_MS : now - fetchedAt >= STALE_AFTER_MS;
}

async function runSync(user: UserId, options: SyncOptions): Promise<SyncResult> {
  const now = options.now ?? Date.now();
  const force = options.force === true;
  const fetcher = options.fetcher ?? fetch;
  const wait =
    options.wait ?? ((milliseconds) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  const handles = listJudgeHandles(user);
  const refresh = handles.filter((item) => needsRefresh(user, item.platform, item.updatedAt, now, force));
  const attempted: Judge[] = [];
  await Promise.all(
    refresh.map(async (item) => {
      const { platform, handle } = item;
      if (!claimJudgeAttempt(user, item, now, FORCE_FLOOR_MS)) return;
      attempted.push(platform);
      let snapshot: JudgeSnapshot | null = null;
      try {
        snapshot = await fetchByPlatform[platform](handle, fetcher, wait);
      } catch {
        /* Keep cached data when a remote request fails. */
      }
      commitAttempt(user, item, now, snapshot);
    }),
  );
  return { rateLimited: force && handles.length > 0 && !attempted.length, refreshed: attempted };
}

function syncUser(user: UserId, options: SyncOptions = {}): Promise<SyncResult> {
  const existing = inFlight.get(user);
  if (existing) return existing;
  const promise = runSync(user, options).finally(() => {
    if (inFlight.get(user) === promise) inFlight.delete(user);
  });
  inFlight.set(user, promise);
  return promise;
}

export async function schedule(caller: UserId, options: SyncOptions = {}) {
  const [result] = await Promise.all([
    syncUser(caller, options),
    options.force ? null : syncUser(partnerOf(caller), options),
    refreshContests(options.fetcher, options.now, options.wait),
  ]);
  return result;
}
