import { cookies } from "next/headers";
import { COOKIE_NAME, timeZone } from "@/server/config";
import { AppError } from "@/server/errors";
import { PEOPLE, partnerOf } from "@/server/people";
import { todayInZone } from "@/server/time";
import type { Me, UserId } from "@/shared/types";
import { lockedUntil } from "./lockout";
import { tokenFromRequest, userForToken } from "./sessions";

export function meFor(user: UserId, now = Date.now()): Me {
  return {
    ...PEOPLE[user],
    partner: PEOPLE[partnerOf(user)],
    today: todayInZone(now),
    now,
    timeZone: timeZone(),
  };
}

/** Who is making this API request. */
export function requireUser(request: Request): UserId {
  const user = userForToken(tokenFromRequest(request));
  if (!user) throw new AppError(lockedUntil() ? "locked" : "unauthorized");
  // A tab built for one person must not read or write as whoever signed in since.
  const expected = request.headers.get("x-duo-owner");
  if (expected && expected !== user) throw new AppError("switched");
  return user;
}

/** Who is looking at this page, or null for a visitor. */
export async function currentMe(): Promise<Me | null> {
  const user = userForToken((await cookies()).get(COOKIE_NAME)?.value);
  return user && meFor(user);
}
