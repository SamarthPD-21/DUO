import { body, guardWrites, json, route, HttpError } from "@/lib/server/http";
import { exactKeys, password } from "@/lib/server/validate";
import {
  reserveLoginAttempt,
  releaseLoginLease,
  createSessionInDb,
  meFor,
  globalLockUntil,
  loginLockMinutes,
  userForToken,
  tokenFromCookie,
  cookieHeader,
  credentials,
  unchanged,
  matches,
} from "@/lib/server/auth";
import { getDb, tx, one, run } from "@/lib/server/db";

export async function POST(request: Request) {
  return route(async () => {
    if (userForToken(tokenFromCookie(request.headers.get("cookie"))))
      throw new HttpError(409, "conflict");
    if (globalLockUntil()) throw new HttpError(403, "locked");
    guardWrites(request);
    if (new URL(request.url).search) throw new HttpError(400, "invalid");
    const b = await body(request);
    exactKeys(b, ["password"], ["password"]);
    const value = password(b.password, "password", 1, 1024);
    const db = getDb();
    const lease = reserveLoginAttempt();
    const limited = () => json({ error: "limited", retryAfter: 30 }, 429);
    if (!lease) return globalLockUntil() ? json({ error: "locked" }, 403) : limited();
    try {
      const before = credentials();
      if (before.length !== 2) throw new HttpError(503, "unavailable");
      const verified = await Promise.all(before.map((row) => matches(value, row)));
      return tx(db, () => {
        const now = Date.now();
        const row = one<{ value: string }>(db, "SELECT value FROM meta WHERE key='login:lease'");
        const active = JSON.parse(row?.value ?? "{}");
        if (
          active?.nonce !== lease.nonce ||
          !Number.isSafeInteger(active.expires) ||
          active.expires <= now ||
          !unchanged(before)
        )
          return limited();
        if (globalLockUntil(now)) throw new HttpError(403, "locked");
        if (verified[0] === verified[1]) {
          const delay = loginLockMinutes() * 60;
          run(
            db,
            "INSERT OR REPLACE INTO lockouts(ip,failed,locked_until) VALUES('global',1,?)",
            now + delay * 1000,
          );
          return json({ error: "locked", retryAfter: delay }, 403);
        }
        const user = before[verified.indexOf(true)].id;
        const session = createSessionInDb(db, user, now);
        return json(meFor(user, now), 200, { "Set-Cookie": cookieHeader(session.token) });
      });
    } finally {
      releaseLoginLease(lease.nonce);
    }
  });
}
