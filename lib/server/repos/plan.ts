import type { PlanDay, PlanItem, UserId } from "../../types";
import { all, getDb } from "../db";
import type { ClassRow, DeadlineRow } from "../db/rows";
import { shiftDate, todayInTz } from "../time";
import { listBlocks } from "./blocks";

interface ContestPlanRow {
  id: string;
  platform: "leetcode" | "codeforces" | "codechef";
  name: string;
  url: string;
  starts_at: number;
  duration_s: number;
  user_id: UserId | null;
}

function weekdayFor(date: string): number {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

function clockAt(timestamp: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: process.env.DUO_TZ || "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(timestamp));
}

export function getPlan(from: string, days: number): { days: PlanDay[] } {
  const to = shiftDate(from, days - 1);
  const byDate = new Map<string, PlanItem[]>(
    Array.from({ length: days }, (_, offset) => [shiftDate(from, offset), []]),
  );
  const push = (date: string, item: PlanItem) => byDate.get(date)?.push(item);

  for (const block of listBlocks(from, to)) {
    push(block.date, {
      kind: "block",
      id: String(block.id),
      title: block.title,
      start: block.start,
      end: block.end,
      who: block.userId,
      ...(block.trackId === null ? {} : { trackId: block.trackId }),
      done: block.done,
    });
  }

  const classes = all<ClassRow>(
    getDb(),
    "SELECT * FROM classes ORDER BY weekday,start_time,id",
  );
  for (let date = from; date <= to; date = shiftDate(date, 1)) {
    const weekday = weekdayFor(date);
    for (const slot of classes) {
      if (slot.weekday !== weekday) continue;
      push(date, {
        kind: "class",
        id: String(slot.id),
        title: slot.title,
        start: slot.start_time,
        end: slot.end_time,
        who: slot.who,
      });
    }
  }

  const fromMs = Date.parse(`${from}T00:00:00Z`) - 24 * 60 * 60_000;
  const toMs = Date.parse(`${shiftDate(to, 1)}T00:00:00Z`) + 24 * 60 * 60_000;
  const contests = all<ContestPlanRow>(
    getDb(),
    `SELECT c.id,c.platform,c.name,c.url,c.starts_at,c.duration_s,cp.user_id
     FROM contests c LEFT JOIN contest_plans cp ON cp.contest_id=c.id
     WHERE c.starts_at>=? AND c.starts_at<? ORDER BY c.starts_at,c.id,cp.user_id`,
    fromMs,
    toMs,
  );
  const contestsById = new Map<string, ContestPlanRow[]>();
  for (const row of contests) {
    const entries = contestsById.get(row.id) ?? [];
    entries.push(row);
    contestsById.set(row.id, entries);
  }
  for (const [id, entries] of contestsById) {
    const contest = entries[0];
    if (!contest) continue;
    const date = todayInTz(new Date(contest.starts_at));
    const planned = new Set(entries.flatMap((row) => row.user_id ? [row.user_id] : []));
    const who: PlanItem["who"] = planned.size === 1 ? [...planned][0] ?? "both" : "both";
    push(date, {
      kind: "contest",
      id,
      title: contest.name,
      start: clockAt(contest.starts_at),
      end: clockAt(contest.starts_at + contest.duration_s * 1000),
      who,
      url: contest.url,
    });
  }

  const deadlines = all<DeadlineRow>(
    getDb(),
    "SELECT id,title,date,who,note,is_estimate FROM deadlines WHERE date BETWEEN ? AND ? ORDER BY date,id",
    from,
    to,
  );
  for (const deadline of deadlines) {
    push(deadline.date, {
      kind: "deadline",
      id: String(deadline.id),
      title: deadline.title,
      who: deadline.who,
    });
  }

  return {
    days: [...byDate.entries()].map(([date, items]) => ({
      date,
      items: items.sort((left, right) =>
        (left.start ?? "").localeCompare(right.start ?? "") || left.title.localeCompare(right.title),
      ),
    })),
  };
}
