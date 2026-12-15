import type { U } from "../types";
import { randomBytes } from "node:crypto";
import { json, HttpError } from "@/lib/server/http";

import { getDb, one, run, tx } from "@/lib/server/db";
import {
  cookieHeader,
  credentials,
  matches,
  unchanged,
  createSessionInDb,
  derive,
} from "@/lib/server/auth";

export async function changePassword(u: U, current: string, next: string) {
  const db = getDb();
  const key = "password:failed:" + u;
  const windowMs = 15 * 60000;
  function failures(now: number) {
    const row = one<{ value: string }>(db, "SELECT value FROM meta WHERE key=?", key);
    const times: unknown = JSON.parse(row?.value ?? "[]");
    return Array.isArray(times)
      ? times.filter((v): v is number => typeof v === "number" && v > now - windowMs)
      : [];
  }
  const limited = (first: number) =>
    json(
      { error: "limited", retryAfter: Math.max(1, Math.ceil((first + windowMs - Date.now()) / 1000)) },
      429,
    );
  const recent = failures(Date.now());
  if (recent.length >= 5) return limited(recent[0]);
  const before = credentials();
  const valid = await matches(
    current,
    before.find((r) => r.id === u)!,
  );
  const reused =
    valid &&
    (current === next ||
      (await matches(
        next,
        before.find((r) => r.id !== u)!,
      )));
  const salt = randomBytes(16);
  const hash = valid && !reused ? await derive(next, salt) : null;
  return tx(db, () => {
    if (!unchanged(before)) throw new HttpError(409, "conflict");
    const now = Date.now();
    const times = failures(now);
    if (times.length >= 5) return limited(times[0]);
    if (!valid) {
      times.push(now);
      run(db, "INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)", key, JSON.stringify(times));
      return times.length >= 5 ? limited(times[0]) : json({ error: "forbidden" }, 403);
    }
    if (!hash) throw new HttpError(400, "invalid");
    run(db, "UPDATE people SET salt=?,hash=?,revision=revision+1 WHERE id=?", salt, hash, u);
    run(db, "DELETE FROM meta WHERE key=?", key);
    run(db, "DELETE FROM sessions WHERE user_id=?", u);
    return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(createSessionInDb(db, u, now).token) });
  });
}
