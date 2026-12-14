import type { Judge, JudgeStats } from "@/lib/types";

export const JUDGE_NAME: Record<Judge | "other", string> = {
  leetcode: "LeetCode",
  codeforces: "Codeforces",
  codechef: "CodeChef",
  other: "Other",
};

export const JUDGES: Judge[] = ["leetcode", "codeforces", "codechef"];

export const DIFFICULTY_COLOR = { easy: "#5ee0b5", medium: "#f4b23e", hard: "#ff7a6b" } as const;

const CONTEST_DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Kolkata",
});

export function formatContestDateTime(epochMs: number): string {
  return CONTEST_DATE_TIME.format(epochMs);
}

export function formatClock(value: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

export interface Tier {
  label: string;
  color: string;
}

const CF_TIERS: Array<[number, string, string]> = [
  [3000, "Legendary grandmaster", "#ff4d4d"],
  [2400, "Grandmaster", "#ff4d4d"],
  [2100, "Master", "#ff9c3a"],
  [1900, "Candidate master", "#c77dff"],
  [1600, "Expert", "#6b9bff"],
  [1400, "Specialist", "#3cc8c8"],
  [1200, "Pupil", "#6fd36f"],
  [0, "Newbie", "#a3a8ba"],
];

const CC_STARS: Array<[number, number, string]> = [
  [2500, 7, "#ff4d4d"],
  [2200, 6, "#ff9c3a"],
  [2000, 5, "#f4d23e"],
  [1800, 4, "#c77dff"],
  [1600, 3, "#6b9bff"],
  [1400, 2, "#6fd36f"],
  [0, 1, "#a3a8ba"],
];

export function tierFor(stats: JudgeStats): Tier | null {
  const rating = stats.rating;
  if (rating === null) return null;
  if (stats.platform === "codeforces") {
    const found = CF_TIERS.find(([min]) => rating >= min);
    return found ? { label: found[1], color: found[2] } : null;
  }
  if (stats.platform === "codechef") {
    const found = CC_STARS.find(([min]) => rating >= min);
    return found ? { label: `${found[1]} star`, color: found[2] } : null;
  }
  return { label: stats.rankLabel ?? "Rated", color: "#f4b23e" };
}

/** "in 2d 4h", "in 35 min", "live now" or "ended". */
export function countdown(startsAt: number, durationS: number, now: number): string {
  const diff = startsAt - now;
  if (diff <= 0) return now < startsAt + durationS * 1000 ? "Live now" : "Ended";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `in ${hours}h ${minutes % 60}m`;
  return `in ${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function minutesAgo(epochMs: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - epochMs) / 60000);
  if (minutes < 1) return "synced just now";
  if (minutes < 60) return `synced ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `synced ${hours}h ago` : `synced ${Math.floor(hours / 24)}d ago`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes} min`;
  return minutes % 60 === 0 ? `${hours}h` : `${hours}h ${minutes % 60}m`;
}

export function lastFetched(judges: JudgeStats[]): number | null {
  const times = judges.map((judge) => judge.fetchedAt).filter((value): value is number => value !== null);
  return times.length ? Math.max(...times) : null;
}
