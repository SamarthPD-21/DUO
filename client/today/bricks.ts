import type { Day, Task, UserId } from "@/shared/types";

/** At most this many bricks per row; longer lists share them proportionally. */
export const MAX_BRICKS = 10;

/** Fill of one brick, 0 (empty) to 1 (filled). */
export type Brick = { fill: number };

export type WallRow = { done: number; total: number; bricks: Brick[] };

/** Each task once by id, so a pinned or imported task never counts twice. */
function unique(tasks: Task[]): Task[] {
  const seen = new Set<number>();
  return tasks.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

/**
 * One brick per task, done first. Above ten tasks the row keeps ten bricks and
 * fills them in proportion, so the last brick can be partly filled.
 * Rows summarise counts and never imply a task order.
 */
export function wallRow(all: Task[]): WallRow {
  const tasks = unique(all);
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  if (total <= MAX_BRICKS) {
    return { done, total, bricks: Array.from({ length: total }, (_, i) => ({ fill: i < done ? 1 : 0 })) };
  }
  const filled = (done * MAX_BRICKS) / total;
  const bricks = Array.from({ length: MAX_BRICKS }, (_, i) => ({
    fill: Math.min(1, Math.max(0, filled - i)),
  }));
  return { done, total, bricks };
}

/** Index of the brick that the most recent completion filled, or -1 when none is filled. */
export function lastFilledBrick(row: WallRow): number {
  for (let i = row.bricks.length - 1; i >= 0; i--) if (row.bricks[i].fill > 0) return i;
  return -1;
}

/** A nonempty list with every task done. Pinned tasks are ordinary tasks here and count once. */
export function isDayWon(all: Task[]): boolean {
  const tasks = unique(all);
  return tasks.length > 0 && tasks.every((t) => t.done);
}

export function memberWon(day: Day, id: UserId): boolean {
  return isDayWon(day.members[id].tasks);
}

export function bothWon(day: Day): boolean {
  return memberWon(day, day.me.id) && memberWon(day, day.me.partner.id);
}

export type DayKind = "past" | "today" | "future";

export function dayKind(day: Day): DayKind {
  if (day.date === day.me.today) return "today";
  return day.date < day.me.today ? "past" : "future";
}
