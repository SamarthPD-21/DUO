import type { Contest, Day, Deadline } from "@/shared/types";
import { clockMinutes, zoneClock } from "@/client/core/dates";

type TimedEntry = {
  key: string;
  kind: "Class" | "Block" | "Contest";
  start: string;
  /** Undefined for instant entries; "24:00" when it runs past midnight. */
  end?: string;
  title: string;
  continues: boolean;
};

const KIND_RANK: Record<TimedEntry["kind"], number> = { Class: 0, Block: 1, Contest: 2 };

function endMinutes(e: TimedEntry): number {
  return e.end === undefined ? clockMinutes(e.start) : clockMinutes(e.end);
}

/** Joined contests that intersect the selected day, in start order. */
export function myContests(day: Day): Contest[] {
  return day.agenda.contests
    .filter((c) => c.going.includes(day.me.id))
    .sort((a, b) => a.startsAt - b.startsAt || a.id.localeCompare(b.id));
}

/** "at HH:MM" for a contest starting on the day, otherwise a continuation label. */
export function contestWhen(c: Contest, day: Day): string {
  const start = zoneClock(c.startsAt, day.me.timeZone);
  return start.date === day.date ? `at ${start.time}` : "(continues)";
}

function contestEntry(c: Contest, day: Day): TimedEntry {
  const start = zoneClock(c.startsAt, day.me.timeZone);
  const end = zoneClock(c.startsAt + c.durationS * 1000, day.me.timeZone);
  const startsToday = start.date === day.date;
  const endsToday = end.date === day.date;
  const time = startsToday ? start.time : "00:00";
  const endTime = c.durationS === 0 ? undefined : endsToday ? end.time : "24:00";
  return {
    key: `k-${c.id}`,
    kind: "Contest",
    start: time,
    end: endTime,
    title: `${c.name}${startsToday ? "" : " (continues)"}`,
    continues: !startsToday,
  };
}

/** My timed entries for the day in the planner timezone, overnight contests clipped to the day. */
function timedEntries(day: Day): TimedEntry[] {
  const me = day.me.id;
  const items: TimedEntry[] = [];
  for (const c of day.agenda.classes) {
    if (c.who !== me && c.who !== "both") continue;
    const title = c.location ? `${c.title} · ${c.location}` : c.title;
    items.push({ key: `c-${c.id}`, kind: "Class", start: c.start, end: c.end, title, continues: false });
  }
  for (const b of day.agenda.blocks) {
    if (b.userId !== me) continue;
    items.push({
      key: `b-${b.id}`,
      kind: "Block",
      start: b.start,
      end: b.end,
      title: b.title,
      continues: false,
    });
  }
  for (const c of myContests(day)) items.push(contestEntry(c, day));
  return items.sort(
    (a, b) =>
      clockMinutes(a.start) - clockMinutes(b.start) ||
      endMinutes(a) - endMinutes(b) ||
      KIND_RANK[a.kind] - KIND_RANK[b.kind] ||
      a.key.localeCompare(b.key, undefined, { numeric: true }),
  );
}

type NextSlot = TimedEntry & { note: string };

function formatIn(mins: number): string {
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `in ${h} h` : `in ${h} h ${m} min`;
}

/** The ongoing entry, otherwise the next one starting today. Only for the real today. */
export function nextSlot(day: Day, now: number): NextSlot | null {
  if (day.date !== day.me.today) return null;
  const cur = clockMinutes(zoneClock(now, day.me.timeZone).time);
  const entries = timedEntries(day);
  const ongoing = entries.find(
    (e) => e.end !== undefined && clockMinutes(e.start) <= cur && cur < endMinutes(e),
  );
  if (ongoing) {
    const note = ongoing.end === "24:00" ? "until after midnight" : `ends at ${ongoing.end}`;
    return { ...ongoing, note };
  }
  const up = entries.find((e) => clockMinutes(e.start) > cur);
  if (!up) return null;
  return { ...up, note: formatIn(clockMinutes(up.start) - cur) };
}

/** My and shared deadlines on the selected day, in a stable order. */
export function dueOn(day: Day): Deadline[] {
  return day.agenda.deadlines
    .filter((d) => d.date === day.date && (d.who === "both" || d.who === day.me.id))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id - b.id);
}
