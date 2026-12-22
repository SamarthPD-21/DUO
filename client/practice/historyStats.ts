import type { DayCount, PracticeHistory, UserId } from "@/shared/types";

export type HistoryDay = PracticeHistory["days"][number];

/** A run of active days: its length and whether it reaches back to the start of the window. */
export type Run = { days: number; boundary: boolean };

export type HistorySummary = {
  /** Days in the last seven with at least one counted solve for the viewer. */
  mine7: number;
  /** Days in the last seven when both people solved at least one. */
  joint7: number;
  /** The viewer's current run, only from two days. */
  run: Run | null;
  /** The current run of days you both solved, only from two days. */
  jointRun: Run | null;
  /** True when nobody has a counted solve anywhere in the window. */
  empty: boolean;
};

export const isActive = (c: DayCount) => c.solved > 0;

/**
 * Consecutive active days ending today, or ending yesterday while today is still open.
 * A run shorter than two days is not shown, so a gap never reads as a broken streak.
 */
export function currentRun(active: boolean[]): Run | null {
  let end = active.length - 1;
  if (end >= 0 && !active[end]) end -= 1;
  let days = 0;
  for (let i = end; i >= 0 && active[i]; i -= 1) days += 1;
  if (days < 2) return null;
  return { days, boundary: days === end + 1 };
}

export function summarize(history: PracticeHistory, me: UserId): HistorySummary {
  const partner: UserId = me === "samu" ? "sansu" : "samu";
  const mine = history.days.map((d) => isActive(d.members[me]));
  const joint = history.days.map((d, i) => mine[i] && isActive(d.members[partner]));
  const last7 = (xs: boolean[]) => xs.slice(-7).filter(Boolean).length;
  return {
    mine7: last7(mine),
    joint7: last7(joint),
    run: currentRun(mine),
    jointRun: currentRun(joint),
    empty: history.days.every((d) => !isActive(d.members.samu) && !isActive(d.members.sansu)),
  };
}

export function runLabel(run: Run): string {
  return run.boundary ? `${run.days}+ days running` : `${run.days} days running`;
}

export const dayWord = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** “2 solves · 1 logged · 1 estimated”, or “No recorded solve”. */
export function dayBreakdown(c: DayCount): string {
  if (c.solved === 0) return "No recorded solve";
  const parts = [c.solved === 1 ? "1 solve" : `${c.solved} solves`];
  if (c.logged > 0) parts.push(`${c.logged} logged`);
  if (c.estimated > 0) parts.push(`${c.estimated} estimated`);
  return parts.join(" · ");
}
