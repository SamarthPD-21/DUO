import { todayInTz } from "./time";
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { cookies } from "next/headers";
import { getDb, one, run, tx } from "./db";
import { COOKIE_NAME, SESSION_DAYS } from "./config";
import { PEOPLE, partnerOf } from "./people";
import type { Me, U } from "../types";
import { HttpError } from "./errors";

export type UserId = U;

export function derive(password: string, salt: Buffer, length = 64): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCallback(
      password,
      salt,
      length,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}

export function meFor(id: U, now = Date.now()): Me {
  const partner = partnerOf(id);
  const timeZone = process.env.DUO_TZ || "Asia/Kolkata";
  const today = todayInTz(new Date(now), timeZone);
  return {
    id,
    name: PEOPLE[id].name,
    nickname: PEOPLE[id].nickname,
    partner: PEOPLE[partner],
    today,
    now,
    timeZone,
  };
}
export function requireMe(): Promise<Me>;
export function requireMe(now?: number): Promise<Me>;
export async function requireMe(now = Date.now()) {
  const user = await requireUser();
  return meFor(user, now);
}

export async function requireUser(request?: Request, allowQuery = false): Promise<U> {
  const token = request
    ? tokenFromCookie(request.headers.get("cookie"))
    : (await cookies()).get(COOKIE_NAME)?.value;
  const user = userForToken(token);
  if (!user && globalLockUntil()) throw new HttpError(403, "locked");
  if (!user) throw new HttpError(401, "unauthorized");
  if (request && !allowQuery && new URL(request.url).search) throw new HttpError(400, "invalid");
  // A tab built for one person must not read or write as whoever signed in since.
  const expected = request?.headers.get("x-duo-owner");
  if (expected && expected !== user) throw new HttpError(409, "switched");

  return user;
}

export function globalLockUntil(now = Date.now()) {
  const db = getDb();
  const row = one<{ locked_until: number }>(
    db,
    "SELECT MAX(locked_until) AS locked_until FROM lockouts",
  );
  const locked = row?.locked_until ?? 0;
  return locked > now ? locked : 0;
}
export function loginLockMinutes(): number {
  const value = Number(process.env.DUO_LOCK_MINUTES);
  return Number.isInteger(value) && value >= 1 && value <= 1440 ? value : 15;
}
export function reserveLoginAttempt(now = Date.now()) {
  const db = getDb();
  return tx(db, () => {
    if (globalLockUntil(now)) return null;
    const nonce = randomBytes(16).toString("hex");
    const existing = one<{ value: string }>(db, "SELECT value FROM meta WHERE key='login:lease'");
    if (existing) {
      try {
        const lease = JSON.parse(existing.value) as { nonce: string; expires: number };
        if (lease.expires > now) return null;
      } catch {
        /* A malformed lease has no valid owner. */
      }
    }
    run(
      db,
      `INSERT INTO meta(key,value) VALUES('login:lease',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      JSON.stringify({ nonce, expires: now + 30000 }),
    );
    return { nonce };
  });
}
export function releaseLoginLease(nonce: string): boolean {
  const db = getDb();
  return tx(db, () => {
    const row = one<{ value: string }>(db, "SELECT value FROM meta WHERE key='login:lease'");
    if (!row) return false;
    try {
      const lease = JSON.parse(row.value) as { nonce: string };
      if (lease.nonce !== nonce) return false;
    } catch {
      return false;
    }
    run(db, "DELETE FROM meta WHERE key='login:lease'");
    return true;
  });
}

export function credentials() {
  return getDb().prepare("SELECT id,salt,hash,revision FROM people ORDER BY id").all() as {
    id: U;
    salt: Uint8Array;
    hash: Uint8Array;
    revision: number;
  }[];
}
export function unchanged(before: ReturnType<typeof credentials>) {
  const after = credentials();
  return (
    before.length === 2 && after.length === 2 && before.every((r, i) => r.revision === after[i].revision)
  );
}
export async function matches(value: string, row: ReturnType<typeof credentials>[number]) {
  return timingSafeEqual(await derive(value, Buffer.from(row.salt)), row.hash);
}
export function createSessionInDb(db: DatabaseSync, userId: U, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = now + SESSION_DAYS * 86400000;
  run(
    db,
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)",
    createHash("sha256").update(token).digest("hex"),
    userId,
    now,
    expiresAt,
  );
  return { token, expiresAt };
}
export function userForToken(token: string | undefined, now = Date.now()) {
  if (!token) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const row = one<{ user_id: U }>(
    getDb(),
    "SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?",
    hash,
    now,
  );
  return row?.user_id ?? null;
}
export function revokeToken(token: string | undefined) {
  if (token)
    run(
      getDb(),
      "DELETE FROM sessions WHERE token_hash=?",
      createHash("sha256").update(token).digest("hex"),
    );
}
export function revokeAllSessions() {
  run(getDb(), "DELETE FROM sessions");
}
export function revokeSessionsFor(user: U) {
  run(getDb(), "DELETE FROM sessions WHERE user_id=?", user);
}

export function cookieHeader(token: string, maxAge = SESSION_DAYS * 86400) {
  const origin = process.env.DUO_ORIGIN || "http://localhost:3000";
  const secure = origin.startsWith("https://") ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
export function clearCookieHeader() {
  return cookieHeader("", 0);
}
export function tokenFromCookie(header: string | null | undefined) {
  return header
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
}
