import { one, run, tx } from "@/server/db";
import { partnerOf } from "@/server/people";
import type { UserId } from "@/shared/types";

const PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_DEVICES = 5;

/** A phone's push token and the hash of the session that registered it. The token ends with that session. */
type Device = { token: string; session: string };

function readDevices(user: UserId): Device[] {
  const row = one<{ value: string }>("SELECT value FROM meta WHERE key=?", `push:${user}`);
  const devices: unknown = JSON.parse(row?.value ?? "[]");
  if (!Array.isArray(devices)) return [];
  return devices.filter(
    (device): device is Device => typeof device?.token === "string" && typeof device?.session === "string",
  );
}

function saveDevices(user: UserId, devices: Device[]) {
  run("INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)", `push:${user}`, JSON.stringify(devices));
}

function isSignedIn(user: UserId, session: string, now = Date.now()) {
  return (
    one("SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?", session, user, now) !==
    undefined
  );
}

/** Tokens of the phones this person is still signed in on. */
export function pushTokens(user: UserId): string[] {
  return readDevices(user)
    .filter((device) => isSignedIn(user, device.session))
    .map((device) => device.token);
}

/** A phone belongs to whoever signed in on it last, so its token leaves the other person's list. */
export function addPushToken(user: UserId, token: string, session: string) {
  tx(() => {
    removePushToken(partnerOf(user), token);
    const others = readDevices(user).filter(
      (device) => device.token !== token && isSignedIn(user, device.session),
    );
    saveDevices(user, [{ token, session }, ...others].slice(0, MAX_DEVICES));
  });
}

export function removePushToken(user: UserId, token: string) {
  saveDevices(
    user,
    readDevices(user).filter((device) => device.token !== token),
  );
}

type Receipt = { status: string; details?: { error?: string } };

/** Best effort: a failed push never fails the request that caused it. */
export async function sendPush(user: UserId, title: string, body: string, data: Record<string, string>) {
  const tokens = pushTokens(user);
  if (tokens.length === 0 || process.env.NODE_ENV === "test") return;
  const messages = tokens.map((to) => ({
    to,
    title,
    body,
    data,
    sound: "chime.wav",
    channelId: "cheers",
    priority: "high",
  }));
  try {
    const response = await fetch(PUSH_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(8000),
    });
    const { data: receipts } = (await response.json()) as { data?: Receipt[] };
    for (const [i, token] of tokens.entries()) {
      // The app was uninstalled from this phone.
      if (receipts?.[i]?.details?.error === "DeviceNotRegistered") removePushToken(user, token);
    }
  } catch {
    // Offline or the push service is unreachable: the app still shows the cheer when it is next opened.
  }
}
