import type { Judge, UserId } from "../../types";
import {
  fetchCodeChef,
} from "./codechef";
import { fetchCodeforces } from "./codeforces";
import { fetchLeetCode } from "./leetcode";
import type { JudgeFetcher, JudgeSnapshot, Wait } from "./types";
import {
  getJudgeLastAttempt,
  getJudgeHandle,
  getJudgeStatRow,
  claimJudgeAttempt,
  listJudgeHandles,
  saveJudgeFailure,
  saveJudgeSnapshot,
} from "../repos/judges";

const STALE_AFTER_MS = 20 * 60_000;
const FORCE_FLOOR_MS = 60_000;
const inFlight = new Map<UserId, Promise<SyncResult>>();

export interface SyncOptions {
  force?: boolean;
  fetcher?: JudgeFetcher;
  now?: number;
  wait?: Wait;
}

export interface SyncResult { rateLimited: boolean; refreshed: Judge[] }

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
  const wait = options.wait ?? ((milliseconds) =>
    new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  const handles = listJudgeHandles(user);
  const refresh = handles.filter((item) =>
    needsRefresh(user, item.platform, item.updatedAt, now, force),
  );
  let rateLimited = force && handles.length > 0 && refresh.length === 0;
  const attempted: Judge[] = [];
  await Promise.all(refresh.map(async ({ platform, handle, updatedAt }) => {
    try {
      const current = getJudgeHandle(user, platform);
      if (!current || current.handle !== handle || current.updatedAt !== updatedAt) return;
      if (!claimJudgeAttempt(user, platform, now, FORCE_FLOOR_MS)) {
        if (force) rateLimited = true;
        return;
      }
      attempted.push(platform);
      const snapshot = await fetchByPlatform[platform](handle, fetcher, wait);
      const afterFetch = getJudgeHandle(user, platform);
      if (!afterFetch || afterFetch.handle !== handle || afterFetch.updatedAt !== updatedAt) return;
      saveJudgeSnapshot(user, platform, snapshot, now);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Judge refresh failed";
      const current = getJudgeHandle(user, platform);
      if (current?.handle === handle && current.updatedAt === updatedAt) {
        saveJudgeFailure(user, platform, message, now);
      }
    }
  }));
  return { rateLimited, refreshed: attempted };
}

export function syncUser(user: UserId, options: SyncOptions = {}): Promise<SyncResult> {
  const existing = inFlight.get(user);
  if (existing) return existing;
  const promise = runSync(user, options).finally(() => {
    if (inFlight.get(user) === promise) inFlight.delete(user);
  });
  inFlight.set(user, promise);
  return promise;
}
