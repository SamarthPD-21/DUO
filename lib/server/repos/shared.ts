import { shiftDate } from "../time";
import type { Agenda } from "../../types";
import { listBlocks } from "./blocks";
import { listClasses } from "./classes";
import { listGoals } from "./goals";
import { listDeadlines } from "./deadlines";
import { safeUrl } from "../validate";
import { all, getDb } from "../db";
import type { J, U } from "../../types";
export function getAgenda(date: string): Agenda {
  const from = new Date(`${date}T12:00:00Z`);
  const weekday = ((from.getUTCDay() + 6) % 7) + 1;
  const dayStart = localMidnight(date);
  const dayEnd = localMidnight(shiftDate(date, 1));
  const db = getDb();
  const rows = all<{
    id: string;
    platform: J;
    name: string;
    url: string;
    starts_at: number;
    duration_s: number;
  }>(
    db,
    `SELECT c.id,c.platform,c.name,c.url,c.starts_at,c.duration_s
 FROM contests c JOIN contest_plans p ON p.contest_id=c.id
 WHERE p.user_id IN ('samu','sansu')
 AND ((c.duration_s=0 AND c.starts_at>=? AND c.starts_at<?) OR (c.duration_s>0 AND c.starts_at<? AND
   c.starts_at+c.duration_s*1000>?))
 GROUP BY c.id
 ORDER BY c.starts_at,c.id`,
    dayStart,
    dayEnd,
    dayEnd,
    dayStart,
  );
  const contests = rows.map((c) => {
    const going = all<{ user_id: U }>(
      getDb(),
      "SELECT user_id FROM contest_plans WHERE contest_id=? ORDER BY user_id",
      c.id,
    ).map((r) => r.user_id);
    return {
      id: c.id,
      platform: c.platform,
      name: c.name,
      url: safeUrl(c.url) ?? "",
      startsAt: c.starts_at,
      durationS: c.duration_s,
      going,
    };
  });
  return {
    date,
    blocks: listBlocks(date),
    classes: listClasses().filter((c) => c.weekday === weekday),
    deadlines: listDeadlines().filter((d) => d.date === date),
    contests,
    goals: listGoals().filter((g) => g.targetDate === date),
  };
}
// Find the first instant of the civil day, including zones which skip local midnight.
function localMidnight(date: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.DUO_TZ || "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const anchor = Date.parse(date + "T00:00:00Z");
  let low = anchor - 86400000,
    high = anchor + 86400000;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (formatter.format(mid) < date) low = mid + 1;
    else high = mid;
  }
  return low;
}
