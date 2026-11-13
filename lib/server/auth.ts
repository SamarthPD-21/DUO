import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { statSync } from "node:fs";
import { getDb, one, run } from "./db";
import { SCRYPT_PARAMS } from "./scrypt-params.mjs";
import { revokeSessions } from "./session-utils.mjs";
import { COOKIE_NAME, DATA_DIR, getPasswordRecords, LOCK_MINUTES, MAX_ATTEMPTS, SESSION_DAYS } from "./config";
import type { LockoutRow, SessionRow } from "./db/rows";
import { PEOPLE, partnerOf } from "./people";
import type { Me, UserId } from "../types";
import { HttpError } from "./errors";

function deriveKey(password: string, salt: Buffer, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, length, { N: SCRYPT_PARAMS.N, maxmem: SCRYPT_PARAMS.maxmem }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
export function meFor(id: UserId): Me {
  const partnerId = partnerOf(id);
  return { ...PEOPLE[id], partner: { ...PEOPLE[partnerId] } };
}

export async function requireUser(): Promise<UserId> {
  const jar = await cookies();
  const user = userForToken(jar.get(COOKIE_NAME)?.value);
  if (!user) throw new HttpError(401, "unauthorized");
  return user;
}

export function clientIp(headers: Headers): string {
  if (process.env.DUO_TRUST_PROXY === "1") {
    const forwarded = headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
    return forwarded?.at(-1) ?? "global";
  }
  return "global";
}

export function lockoutState(ip: string, now = Date.now()): { locked: boolean; failed: number; lockedUntil: number } {
  const db = getDb();
  run(db, "DELETE FROM lockouts WHERE locked_until>0 AND locked_until<=?", now);
  const row = one<LockoutRow>(db, "SELECT ip,failed,locked_until FROM lockouts WHERE ip=?", ip);
  return { locked: Boolean(row && row.locked_until > now), failed: row?.failed ?? 0, lockedUntil: row?.locked_until ?? 0 };
}

export function clearFailures(ip: string): void {
  run(getDb(), "DELETE FROM lockouts WHERE ip=?", ip);
}

export function recordFailure(ip: string, now = Date.now()): { locked: boolean; lockedUntil: number } {
  const db = getDb();
  const state = lockoutState(ip, now);
  if (state.locked) return { locked: true, lockedUntil: state.lockedUntil };
  const failed = state.lockedUntil > now ? 0 : state.failed + 1;
  const lockedUntil = failed >= MAX_ATTEMPTS ? now + LOCK_MINUTES * 60_000 : 0;
  run(db, "INSERT INTO lockouts(ip,failed,locked_until) VALUES(?,?,?) ON CONFLICT(ip) DO UPDATE SET failed=excluded.failed,locked_until=excluded.locked_until", ip, failed, lockedUntil);
  return { locked: lockedUntil > now, lockedUntil };
}

export function unlockAll(): void {
  getDb().exec("DELETE FROM lockouts");
}

interface Credential { salt: Buffer; hash: Buffer }
type Credentials = Record<UserId, Credential>;
let cachedCredentials: Credentials | null | undefined;
let credentialMtime = -1;

function loadCredentials(): Credentials | null {
  let mtime = -1;
  try { mtime = statSync(`${DATA_DIR}/auth.json`).mtimeMs; } catch { /* no auth file yet */ }
  if (cachedCredentials !== undefined && mtime === credentialMtime) return cachedCredentials;
  credentialMtime = mtime;
  const records = getPasswordRecords();
  const result = {} as Partial<Credentials>;
  for (const user of ["samu", "sansu"] as const) {
    const password = process.env[user === "samu" ? "DUO_SAMU_PASSWORD" : "DUO_SANSU_PASSWORD"];
    if (password) {
      const salt = createHash("sha256").update(`duo-env:${user}`).digest().subarray(0, 16);
      result[user] = { salt, hash: Buffer.from(password) };
    } else if (records[user]) {
      result[user] = { salt: Buffer.from(records[user].salt, "hex"), hash: Buffer.from(records[user].hash, "hex") };
    } else {
      cachedCredentials = null;
      return null;
    }
  }
  cachedCredentials = result as Credentials;
  return cachedCredentials;
}

export function passwordStatus(): "configured" | "missing" {
  return loadCredentials() ? "configured" : "missing";
}

export async function verifyPassword(password: string): Promise<UserId | null> {
  const credentials = loadCredentials();
  if (!credentials) return null;
  const matches = await Promise.all((["samu", "sansu"] as const).map(async (user) => {
    const credential = credentials[user];
    const candidate = process.env[user === "samu" ? "DUO_SAMU_PASSWORD" : "DUO_SANSU_PASSWORD"]
      ? Buffer.from(password)
      : await deriveKey(password, credential.salt, credential.hash.length);
    return candidate.length === credential.hash.length && timingSafeEqual(candidate, credential.hash) ? user : null;
  }));
  return matches[0] ?? matches[1];
}

export function createSession(userId: UserId, now = Date.now()): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = now + SESSION_DAYS * 86_400_000;
  const db = getDb();
  run(db, "DELETE FROM sessions WHERE expires_at<=?", now);
  run(db, "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)", createHash("sha256").update(token).digest("hex"), userId, now, expiresAt);
  return { token, expiresAt };
}

export function userForToken(token: string | undefined, now = Date.now()): UserId | null {
  if (!token) return null;
  const db = getDb();
  run(db, "DELETE FROM sessions WHERE expires_at<=?", now);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const row = one<SessionRow>(db, "SELECT token_hash,user_id,created_at,expires_at FROM sessions WHERE token_hash=? AND expires_at>?", tokenHash, now);
  return row?.user_id ?? null;
}

export function revokeToken(token: string | undefined): void {
  if (token) run(getDb(), "DELETE FROM sessions WHERE token_hash=?", createHash("sha256").update(token).digest("hex"));
}

export function revokeAllSessions(): void {
  revokeSessions(getDb());
}

export function cookieHeader(token: string, maxAge = SESSION_DAYS * 86_400): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function tokenFromCookie(header: string | null): string | undefined {
  return header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
}
