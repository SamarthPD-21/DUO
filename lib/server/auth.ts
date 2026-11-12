import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { getDb } from "./db";
import {
  COOKIE_NAME,
  getPasswordRecords,
  LOCK_MINUTES,
  MAX_ATTEMPTS,
  SESSION_DAYS,
} from "./config";
import type { Me, UserId } from "../types";
const people: Record<UserId, Omit<Me, "partner">> = {
  samu: { id: "samu", name: "Samarth", nickname: "Samu" },
  sansu: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
};
export function meFor(id: UserId): Me {
  const partnerId = id === "samu" ? "sansu" : "samu";
  return { ...people[id], partner: { ...people[partnerId] } };
}
// Lockout key. Client-sent IP headers are forgeable (Next only fills x-forwarded-for when absent),
// so unless a trusted reverse proxy overwrites x-forwarded-for, a wrong password locks the whole site.
export function clientIp(headers: Headers): string {
  if (process.env.DUO_TRUST_PROXY === "1") {
    return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "global";
  }
  return "global";
}
export function lockoutState(ip: string, now = Date.now()): {
  locked: boolean;
  failed: number;
  lockedUntil: number;
} {
  const row = getDb().prepare(
    "SELECT failed,locked_until FROM lockouts WHERE ip=?",
  ).get(ip) as {
    failed: number;
    locked_until: number;
  } | undefined;
  return {
    locked: !!row && row.locked_until > now,
    failed: row?.failed ?? 0,
    lockedUntil: row?.locked_until ?? 0,
  };
}
export function clearFailures(ip: string): void {
  getDb().prepare("DELETE FROM lockouts WHERE ip=?").run(ip);
}
export function recordFailure(ip: string, now = Date.now()): {
  locked: boolean;
  lockedUntil: number;
} {
  const db = getDb();
  const state = lockoutState(ip, now);
  const failed = state.failed + 1;
  const lockedUntil = failed >= MAX_ATTEMPTS ? now + LOCK_MINUTES * 60000 : 0;
  db.prepare(
    "INSERT INTO lockouts(ip,failed,locked_until) VALUES(?,?,?) ON CONFLICT(ip) DO UPDATE SET failed=excluded.failed,locked_until=excluded.locked_until",
  ).run(ip, failed, lockedUntil);
  return { locked: lockedUntil > now, lockedUntil };
}
export function unlockAll(): void {
  getDb().exec("DELETE FROM lockouts");
}
let cachedCredentials:
  | Record<UserId, {
    salt: Buffer;
    hash: Buffer;
  }>
  | null
  | undefined;
function credentials():
  | Record<UserId, {
    salt: Buffer;
    hash: Buffer;
  }>
  | null {
  if (cachedCredentials !== undefined) {
    return cachedCredentials;
  }
  const records = getPasswordRecords();
  const env = {
    samu: process.env.DUO_SAMU_PASSWORD,
    sansu: process.env.DUO_SANSU_PASSWORD,
  };
  if (env.samu && env.sansu && env.samu === env.sansu) {
    cachedCredentials = null;
    return null;
  }
  const result = {} as Record<UserId, {
    salt: Buffer;
    hash: Buffer;
  }>;
  for (const id of ["samu", "sansu"] as const) {
    const password = env[id];
    if (password) {
      const salt = randomBytes(16);
      result[id] = {
        salt,
        hash: scryptSync(password, salt, 64, {
          N: 1 << 15,
          maxmem: 64 * 1024 * 1024,
        }),
      };
    } else if (records[id]) {
      result[id] = {
        salt: Buffer.from(records[id]!.salt, "hex"),
        hash: Buffer.from(records[id]!.hash, "hex"),
      };
    } else {
      cachedCredentials = null;
      return null;
    }
  }
  cachedCredentials = result;
  return cachedCredentials;
}
export function passwordStatus(): "configured" | "missing" {
  return credentials() ? "configured" : "missing";
}
export function verifyPassword(password: string): UserId | null {
  const creds = credentials();
  if (!creds) {
    return null;
  }
  const candidate = (id: UserId) =>
    scryptSync(password, creds[id].salt, creds[id].hash.length, {
      N: 1 << 15,
      maxmem: 64 * 1024 * 1024,
    });
  const samu = candidate("samu");
  const sansu = candidate("sansu");
  const matchSamu = samu.length === creds.samu.hash.length &&
    timingSafeEqual(samu, creds.samu.hash);
  const matchSansu = sansu.length === creds.sansu.hash.length &&
    timingSafeEqual(sansu, creds.sansu.hash);
  return matchSamu ? "samu" : matchSansu ? "sansu" : null;
}
export function createSession(userId: UserId, now = Date.now()): {
  token: string;
  expiresAt: number;
} {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = now + SESSION_DAYS * 86400000;
  getDb().prepare(
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)",
  ).run(
    createHash("sha256").update(token).digest("hex"),
    userId,
    now,
    expiresAt,
  );
  return { token, expiresAt };
}
export function userForToken(
  token: string | undefined,
  now = Date.now(),
): UserId | null {
  if (!token) {
    return null;
  }
  const hash = createHash("sha256").update(token).digest("hex");
  const row = getDb().prepare(
    "SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?",
  ).get(hash, now) as {
    user_id: UserId;
  } | undefined;
  return row?.user_id ?? null;
}
export function revokeToken(token: string | undefined): void {
  if (!token) {
    return;
  }
  getDb().prepare("DELETE FROM sessions WHERE token_hash=?").run(
    createHash("sha256").update(token).digest("hex"),
  );
}
export function cookieHeader(
  token: string,
  maxAge = SESSION_DAYS * 86400,
): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${
    process.env.NODE_ENV === "production" ? "; Secure" : ""
  }`;
}
credentials();
export function tokenFromCookie(header: string | null): string | undefined {
  return header?.split(";").map((x) => x.trim()).find((x) =>
    x.startsWith(`${COOKIE_NAME}=`)
  )?.slice(COOKIE_NAME.length + 1);
}
