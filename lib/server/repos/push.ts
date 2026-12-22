import { createHash } from "node:crypto";
import { getDb, one, run, tx } from "../db";
import { HttpError } from "../errors";
import { partnerOf } from "../people";
import type { U } from "../../types";

const PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_DEVICES = 5;
const key = (user: U) => `push:${user}`;
/** A phone's push token and the session that registered it; the token dies with that session. */
type Entry = { token: string; session: string };

export function pushToken(value: unknown): string {
  if (typeof value !== "string" || !/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/.test(value))
    throw new HttpError(400, "invalid");
  return value;
}

export function sessionHash(cookieToken: string): string {
  return createHash("sha256").update(cookieToken).digest("hex");
}

function entries(user: U): Entry[] {
  const row = one<{ value: string }>(getDb(), "SELECT value FROM meta WHERE key=?", key(user));
  try {
    const list = JSON.parse(row?.value ?? "[]");
    return Array.isArray(list)
      ? list.filter((e): e is Entry => typeof e?.token === "string" && typeof e?.session === "string")
      : [];
  } catch {
    return [];
  }
}

function save(user: U, list: Entry[]) {
  run(getDb(), "INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)", key(user), JSON.stringify(list));
}

/** Tokens whose registering session is still signed in (sign-out, expiry and password change end them). */
export function pushTokens(user: U, now = Date.now()): string[] {
  return entries(user)
    .filter((e) =>
      one(getDb(), "SELECT 1 AS ok FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?", e.session, user, now),
    )
    .map((e) => e.token);
}

/** A phone belongs to whoever signed in on it last, so its token leaves the other person's list. */
export function addPushToken(user: U, token: string, session: string) {
  const partner = partnerOf(user);
  tx(getDb(), () => {
    save(partner, entries(partner).filter((e) => e.token !== token));
    const live = new Set(pushTokens(user));
    const kept = entries(user).filter((e) => e.token !== token && live.has(e.token));
    save(user, [{ token, session }, ...kept].slice(0, MAX_DEVICES));
  });
}

export function removePushToken(user: U, token: string) {
  save(user, entries(user).filter((e) => e.token !== token));
}

/** Best effort: a failed push never fails the request that caused it. */
export async function sendPush(user: U, title: string, body: string, data: Record<string, string> = {}) {
  const tokens = pushTokens(user);
  if (!tokens.length || process.env.NODE_ENV === "test") return;
  try {
    const res = await fetch(PUSH_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(
        tokens.map((to) => ({ to, title, body, data, sound: "chime.wav", channelId: "cheers", priority: "high" })),
      ),
      signal: AbortSignal.timeout(8000),
    });
    const out = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    const gone = tokens.filter((_, i) => out.data?.[i]?.details?.error === "DeviceNotRegistered");
    // Re-read inside the transaction so a phone that registered meanwhile is kept.
    if (gone.length) tx(getDb(), () => save(user, entries(user).filter((e) => !gone.includes(e.token))));
  } catch {
    // Offline or Expo unreachable: the app's own poll still shows the cheer.
  }
}
