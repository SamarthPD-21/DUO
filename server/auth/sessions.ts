import { createHash, randomBytes } from "node:crypto";
import { COOKIE_NAME, SESSION_DAYS } from "@/server/config";
import { one, run } from "@/server/db";
import type { UserId } from "@/shared/types";

const DAY_MS = 86_400_000;

/** Only this hash is stored, so a copy of the database cannot be used to sign in. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(user: UserId, now = Date.now()): string {
  const token = randomBytes(32).toString("base64url");
  run(
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)",
    hashToken(token),
    user,
    now,
    now + SESSION_DAYS * DAY_MS,
  );
  return token;
}

export function userForToken(token: string | undefined, now = Date.now()): UserId | null {
  if (!token) return null;
  const session = one<{ user_id: UserId }>(
    "SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?",
    hashToken(token),
    now,
  );
  return session?.user_id ?? null;
}

export function revokeSession(token: string | undefined): void {
  if (token) run("DELETE FROM sessions WHERE token_hash=?", hashToken(token));
}

export function sessionCookie(token: string, maxAge = (SESSION_DAYS * DAY_MS) / 1000): string {
  const secure = process.env.DUO_ORIGIN?.startsWith("https://") ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export const expiredCookie = () => sessionCookie("", 0);

export function tokenFromRequest(request: Request): string | undefined {
  const prefix = `${COOKIE_NAME}=`;
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(prefix))
    ?.slice(prefix.length);
}
