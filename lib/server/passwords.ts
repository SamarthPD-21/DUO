import { createHash } from "node:crypto";
import { getDb, run } from "./db";
import { verifyPassword } from "./auth";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, savePasswords } from "./password-file.mjs";
import type { UserId } from "../types";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 5;
const tries = new Map<UserId, { count: number; since: number }>();
let writing: Promise<unknown> = Promise.resolve();

export type ChangeResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/** Counts every attempt, right or wrong, so the "already in use" check cannot be used to guess a password. */
function allowAttempt(user: UserId, now: number): boolean {
  const entry = tries.get(user);
  if (!entry || now - entry.since > WINDOW_MS) {
    tries.set(user, { count: 1, since: now });
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_TRIES;
}

export function resetPasswordAttempts(): void {
  tries.clear();
}

/**
 * Changes the signed-in person's password after checking the current one. Other sessions of that person are
 * signed out; the session making the change stays signed in.
 */
export async function changePassword(
  user: UserId,
  currentToken: string,
  current: unknown,
  next: unknown,
  now = Date.now(),
): Promise<ChangeResult> {
  if (process.env.DUO_SAMU_PASSWORD || process.env.DUO_SANSU_PASSWORD) {
    return { ok: false, status: 409, error: "Passwords are set by the server's environment and can't be changed here." };
  }
  if (typeof current !== "string" || typeof next !== "string" || current.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, status: 400, error: "Enter your current and new password." };
  }
  if (next.length < MIN_PASSWORD_LENGTH || next.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, status: 400, error: `The new password needs at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (!allowAttempt(user, now)) {
    return { ok: false, status: 429, error: "Too many attempts. Try again in 15 minutes." };
  }
  if ((await verifyPassword(current)) !== user) {
    return { ok: false, status: 403, error: "Your current password is not right." };
  }
  if (next === current) {
    return { ok: false, status: 400, error: "Pick a password you are not using now." };
  }
  // Each password decides who signs in, so two people can never share one.
  if ((await verifyPassword(next)) !== null) {
    return { ok: false, status: 400, error: "That password can't be used. Pick a different one." };
  }

  const save = writing.then(() => savePasswords({ [user]: next }));
  writing = save.catch(() => undefined);
  await save;

  const tokenHash = createHash("sha256").update(currentToken).digest("hex");
  run(getDb(), "DELETE FROM sessions WHERE user_id=? AND token_hash<>?", user, tokenHash);
  tries.delete(user);
  return { ok: true };
}
