import type { Agenda, Goal, Note, Milestone, Track, UserId } from "@/shared/types";
import { addDays, clockMinutes } from "@/client/core/dates";
import type { AgendaItem } from "./weekAgenda";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: MONTHS[m - 1], d };
}

/** "14 – 20 Dec 2026", or without the year when `short`. Month and year appear once when shared. */
export function weekRange(from: string, short = false): string {
  const a = parts(from);
  const b = parts(addDays(from, 6));
  const year = short ? "" : ` ${b.y}`;
  if (a.y !== b.y)
    return short ? `${a.d} ${a.m} – ${b.d} ${b.m}` : `${a.d} ${a.m} ${a.y} – ${b.d} ${b.m} ${b.y}`;
  if (a.m !== b.m) return `${a.d} ${a.m} – ${b.d} ${b.m}${year}`;
  return `${a.d} – ${b.d} ${b.m}${year}`;
}

export type DayMarks = { busy: boolean; shared: boolean };

/** A dot for any plan; a double stroke when a class or contest belongs to both people. */
export function dayMarks(items: AgendaItem[]): DayMarks {
  const shared = items.some(
    (it) => (it.kind === "Class" || it.kind === "Contest") && it.participants.length === 2,
  );
  return { busy: items.length > 0, shared };
}

const WINDOW_START = 9 * 60;
const WINDOW_END = 21 * 60;
const SLOT = 30;

export const clockLabel = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/**
 * The first free half hour on both calendars between 09:00 and 21:00, starting after now on
 * today and at 09:00 on later days. Past days and full days get no suggestion.
 */
export function studySlot(items: AgendaItem[], date: string, today: string, nowTime: string): string | null {
  if (date < today) return null;
  const now = date === today ? clockMinutes(nowTime) : 0;
  let start = Math.max(WINDOW_START, Math.ceil(now / SLOT) * SLOT);
  const busy = items.filter((it) => it.sortStart >= 0 && it.sortEnd > it.sortStart);
  for (; start + SLOT <= WINDOW_END; start += SLOT) {
    const end = start + SLOT;
    if (!busy.some((it) => it.sortStart < end && start < it.sortEnd)) return clockLabel(start);
  }
  return null;
}

export type Recap = { kind: "so-far" | "recap"; blocks: number; contests: number };

/**
 * Finished blocks across both people and contests both joined, for this week so far or a past
 * week. Future weeks, and weeks where neither sentence applies, get nothing.
 */
export function weekRecap(days: Agenda[], today: string): Recap | null {
  const first = days[0]?.date;
  if (!first || first > today) return null;
  const blocks = new Set<number>();
  const contests = new Set<string>();
  for (const day of days) {
    for (const b of day.blocks) if (b.done) blocks.add(b.id);
    for (const c of day.contests)
      if (c.going.includes("samu") && c.going.includes("sansu")) contests.add(c.id);
  }
  if (blocks.size === 0 && contests.size === 0) return null;
  const kind = addDays(first, 6) < today ? "recap" : "so-far";
  return { kind, blocks: blocks.size, contests: contests.size };
}

export function recapSentences(r: Recap): string[] {
  const out: string[] = [];
  if (r.blocks > 0) out.push(`You finished ${r.blocks} ${r.blocks === 1 ? "block" : "blocks"} between you.`);
  if (r.contests > 0) {
    out.push(`You planned ${r.contests} ${r.contests === 1 ? "contest" : "contests"} together.`);
  }
  return out;
}

export type GoalGlimpse = {
  goal: Goal;
  track: string | null;
  next: Milestone | null;
  done: number;
  total: number;
};

const byDate = (a: Goal, b: Goal) => {
  if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate) || a.id - b.id;
  if (a.targetDate) return -1;
  if (b.targetDate) return 1;
  return a.id - b.id;
};

/** The nearest active goal of one person and its next unfinished step. */
export function goalGlimpse(goals: Goal[], owner: UserId, tracks: Track[]): GoalGlimpse | null {
  const goal = goals.filter((g) => g.userId === owner && g.status === "active").sort(byDate)[0];
  if (!goal) return null;
  const steps = [...goal.milestones].sort((a, b) => a.sort - b.sort || a.id - b.id);
  const track = goal.trackId
    ? (tracks.find((t) => t.id === goal.trackId && t.userId === owner)?.name ?? null)
    : null;
  return {
    goal,
    track,
    next: steps.find((s) => !s.done) ?? null,
    done: steps.filter((s) => s.done).length,
    total: steps.length,
  };
}

export const allStepsDone = (g: GoalGlimpse | null) => g !== null && g.total > 0 && g.done === g.total;

/** The most recently changed pinned note. */
export function pinnedNote(notes: Note[]): Note | null {
  return notes.filter((n) => n.pinned).sort((a, b) => b.updatedAt - a.updatedAt || b.id - a.id)[0] ?? null;
}
