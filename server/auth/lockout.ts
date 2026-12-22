import { randomBytes } from "node:crypto";
import { one, run, tx } from "@/server/db";

/**
 * One wrong password pauses new sign-ins for everyone who is not already signed in. Guesses are checked
 * one at a time under a short lease, so a burst of parallel guesses cannot beat the lock.
 */

const LEASE_KEY = "login:lease";
const LEASE_MS = 30_000;
const WAIT_MS = 100;
const MAX_WAITS = 30;

export function lockMinutes(): number {
  const minutes = Number(process.env.DUO_LOCK_MINUTES);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440 ? minutes : 15;
}

/** When the current pause ends, or 0 when sign-ins are open. */
export function lockedUntil(now = Date.now()): number {
  const row = one<{ until: number | null }>("SELECT MAX(locked_until) AS until FROM lockouts");
  const until = row?.until ?? 0;
  return until > now ? until : 0;
}

export function lockSignIns(now = Date.now()): { retryAfter: number } {
  const seconds = lockMinutes() * 60;
  run("INSERT OR REPLACE INTO lockouts(ip,failed,locked_until) VALUES('global',1,?)", now + seconds * 1000);
  return { retryAfter: seconds };
}

type Lease = { nonce: string; expires: number };

function readLease(): Lease | null {
  const row = one<{ value: string }>("SELECT value FROM meta WHERE key=?", LEASE_KEY);
  try {
    const lease = JSON.parse(row?.value ?? "null") as Partial<Lease> | null;
    return typeof lease?.nonce === "string" && Number.isSafeInteger(lease.expires) ? (lease as Lease) : null;
  } catch {
    return null; // A malformed lease has no owner.
  }
}

export function holdsLease(nonce: string, now = Date.now()): boolean {
  const lease = readLease();
  return lease !== null && lease.nonce === nonce && lease.expires > now;
}

function takeLease(now = Date.now()): string | null {
  return tx(() => {
    const current = readLease();
    if (current && current.expires > now) return null;
    const nonce = randomBytes(16).toString("hex");
    run(
      "INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)",
      LEASE_KEY,
      JSON.stringify({ nonce, expires: now + LEASE_MS }),
    );
    return nonce;
  });
}

/**
 * Takes the sign-in lease, waiting briefly if the other person is signing in right now. Returns null when
 * sign-ins became locked meanwhile or the wait ran out.
 */
export async function waitForLease(): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_WAITS; attempt++) {
    if (lockedUntil()) return null;
    const nonce = takeLease();
    if (nonce) return nonce;
    await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  }
  return null;
}

export function releaseLease(nonce: string): void {
  if (readLease()?.nonce === nonce) run("DELETE FROM meta WHERE key=?", LEASE_KEY);
}
