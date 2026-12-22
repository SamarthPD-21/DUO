import { one, run, tx } from "@/server/db";
import { AppError, invalid } from "@/server/errors";
import type { UserId } from "@/shared/types";
import { credentialsUnchanged, hashNewPassword, passwordMatches, readCredentials } from "./credentials";
import { createSession } from "./sessions";

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const failuresKey = (user: UserId) => `password:failed:${user}`;

function recentFailures(user: UserId, now: number): number[] {
  const row = one<{ value: string }>("SELECT value FROM meta WHERE key=?", failuresKey(user));
  const times: unknown = JSON.parse(row?.value ?? "[]");
  if (!Array.isArray(times)) return [];
  return times.filter((time): time is number => typeof time === "number" && time > now - WINDOW_MS);
}

function limited(failures: number[], now: number) {
  const retryAfter = Math.max(1, Math.ceil((failures[0] + WINDOW_MS - now) / 1000));
  return new AppError("limited", { retryAfter });
}

/** Replaces the caller's password, signs out their other devices and returns a fresh session token. */
export async function changePassword(user: UserId, current: string, next: string): Promise<string> {
  const before = readCredentials();
  const mine = before.find((row) => row.id === user);
  const partner = before.find((row) => row.id !== user);
  if (!mine || !partner) throw new AppError("unavailable");
  const failures = recentFailures(user, Date.now());
  if (failures.length >= MAX_FAILURES) throw limited(failures, Date.now());

  const correct = await passwordMatches(current, mine);
  // Each password decides who signs in, so two people can never share one.
  const usable = correct && current !== next && !(await passwordMatches(next, partner));
  const replacement = usable ? await hashNewPassword(next) : null;

  // Returned rather than thrown: throwing would roll back the failure it has just recorded.
  const result = tx((): string | AppError => {
    if (!credentialsUnchanged(before)) return new AppError("conflict");
    const now = Date.now();
    const times = recentFailures(user, now);
    if (times.length >= MAX_FAILURES) return limited(times, now);
    if (!correct) {
      times.push(now);
      run("INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)", failuresKey(user), JSON.stringify(times));
      return times.length >= MAX_FAILURES ? limited(times, now) : new AppError("forbidden");
    }
    if (!replacement) return invalid("next");
    const { salt, hash } = replacement;
    run("UPDATE people SET salt=?,hash=?,revision=revision+1 WHERE id=?", salt, hash, user);
    run("DELETE FROM meta WHERE key=?", failuresKey(user));
    run("DELETE FROM sessions WHERE user_id=?", user);
    return createSession(user, now);
  });
  if (result instanceof AppError) throw result;
  return result;
}
