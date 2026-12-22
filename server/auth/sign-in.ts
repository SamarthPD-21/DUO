import { tx } from "@/server/db";
import { AppError } from "@/server/errors";
import type { Me } from "@/shared/types";
import { credentialsUnchanged, passwordMatches, readCredentials } from "./credentials";
import { meFor } from "./identity";
import { holdsLease, lockedUntil, lockSignIns, releaseLease, waitForLease } from "./lockout";
import { createSession } from "./sessions";

type SignIn = { me: Me; token: string };

const limited = () => new AppError("limited", { retryAfter: 30 });

/** The password alone decides who signs in. A wrong one pauses new sign-ins. */
export async function signIn(password: string): Promise<SignIn> {
  const lease = await waitForLease();
  if (!lease) throw lockedUntil() ? new AppError("locked") : limited();
  try {
    const credentials = readCredentials();
    if (credentials.length !== 2) throw new AppError("unavailable");
    const matches = await Promise.all(credentials.map((row) => passwordMatches(password, row)));

    // Returned rather than thrown: throwing would roll back the lock it has just written.
    const result = tx((): SignIn | AppError => {
      const now = Date.now();
      if (!holdsLease(lease, now) || !credentialsUnchanged(credentials)) return limited();
      if (lockedUntil(now)) return new AppError("locked");
      const user = credentials.filter((_, i) => matches[i]);
      if (user.length !== 1) return new AppError("locked", lockSignIns(now));
      return { me: meFor(user[0].id, now), token: createSession(user[0].id, now) };
    });
    if (result instanceof AppError) throw result;
    return result;
  } finally {
    releaseLease(lease);
  }
}
