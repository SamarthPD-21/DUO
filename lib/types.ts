// Shared contract between the API (lib/server, app/api) and the UI (app, components).
// Keep shapes in sync with PLAN.md.

export type UserId = "samu" | "sansu";
export type Judge = "leetcode" | "codeforces" | "codechef";

export interface TaskInput {
  date: string;
  title: string;
  trackId?: number | null;
  estMinutes?: number;
  priority?: 1 | 2 | 3;
}
export interface FocusInput {
  date: string;
  minutes: number;
  trackId?: number | null;
  taskId?: number | null;
  note?: string;
}
export interface CheckinInput {
  energy: number;
  mood: number;
  hours: number;
  wins?: string;
  blockers?: string;
  tomorrow?: string;
}
export interface GoalInput {
  title: string;
  description?: string;
  trackId?: number | null;
  targetDate?: string | null;
  status?: "active" | "done";
}
export interface DeadlineInput {
  title: string;
  date: string;
  who: UserId | "both";
  note?: string;
  isEstimate?: boolean;
}
export interface SetHandlesInput {
  leetcode?: string;
  codeforces?: string;
  codechef?: string;
}
export interface DsaSettingsInput { dailyTarget: number }
export interface ProblemInput {
  title: string;
  url: string;
  platform: Judge | "other";
  difficulty: "easy" | "medium" | "hard" | "unknown";
  topics?: string[];
  notes?: string;
  solvedOn: string;
}
export interface ProblemPatch {
  title?: string;
  url?: string;
  platform?: Judge | "other";
  difficulty?: "easy" | "medium" | "hard" | "unknown";
  topics?: string[];
  notes?: string;
  solvedOn?: string;
  revise?: "done" | "again";
}
export interface ContestPlanInput { going: boolean }
export interface TimeBlockInput {
  date: string;
  start: string;
  end: string;
  title: string;
  trackId?: number | null;
  kind: "focus" | "dsa" | "class" | "other";
}
export interface TimeBlockPatch {
  date?: string;
  start?: string;
  end?: string;
  title?: string;
  trackId?: number | null;
  kind?: "focus" | "dsa" | "class" | "other";
  done?: boolean;
}

export interface JudgeStats {
  platform: Judge;
  handle: string;
  ok: boolean;
  error: string | null;
  fetchedAt: number | null;
  solved: number;
  easy: number | null;
  medium: number | null;
  hard: number | null;
  rating: number | null;
  maxRating: number | null;
  rankLabel: string | null;
  contests: number | null;
}
export interface JudgeHandle { platform: Judge; handle: string; updatedAt: number }
export interface SolvedProblem {
  platform: Judge | "other";
  title: string;
  url: string | null;
  difficulty: string | null;
  solvedAt: number;
}
export interface DsaMember {
  userId: UserId;
  target: number;
  solvedToday: number;
  streak: number;
  weekSolved: number;
  judges: JudgeStats[];
  today: SolvedProblem[];
  last30: { date: string; solved: number }[];
  dueRevisions: number;
}
export interface Contest {
  id: string;
  platform: Judge;
  name: string;
  url: string;
  startsAt: number;
  durationS: number;
  going: UserId[];
}
export interface DsaOverview {
  date: string;
  me: DsaMember;
  partner: DsaMember;
  team: { streak: number; bestStreak: number; weekSolved: number; allTimeSolved: number };
  contests: Contest[];
}
export interface ProblemEntry {
  id: number;
  userId: UserId;
  title: string;
  url: string;
  platform: Judge | "other";
  difficulty: "easy" | "medium" | "hard" | "unknown";
  topics: string[];
  notes: string;
  solvedOn: string;
  revisitStage: number;
  revisitOn: string | null;
  createdAt: number;
}
export interface PlanItem {
  kind: "block" | "class" | "contest" | "deadline";
  id: string;
  title: string;
  start?: string;
  end?: string;
  who: UserId | "both";
  trackId?: number;
  done?: boolean;
  url?: string;
}
export interface PlanDay { date: string; items: PlanItem[] }
export interface TimeBlock {
  id: number;
  userId: UserId;
  date: string;
  start: string;
  end: string;
  title: string;
  trackId: number | null;
  kind: "focus" | "dsa" | "class" | "other";
  done: boolean;
  createdAt: number;
}

export interface DayGoal {
  id: number; userId: UserId; date: string; title: string; trackId: number | null;
  done: boolean; doneAt: number | null; sort: number; createdAt: number;
}
export interface DayPlan { userId: UserId; date: string; mission: string; goals: DayGoal[] }
export interface DayGoalInput { date: string; title: string; trackId?: number | null }

export interface ClassSlot {
  id: number; title: string; weekday: 1|2|3|4|5|6|7; start: string; end: string;
  location: string; who: UserId | "both"; note: string; createdBy: UserId; createdAt: number;
}
export interface ClassInput {
  title: string; weekday: number; start: string; end: string; location?: string;
  who: UserId | "both"; note?: string;
}

export interface Note {
  id: number; title: string; body: string; pinned: boolean; version: number;
  createdBy: UserId; updatedBy: UserId; createdAt: number; updatedAt: number;
}
export interface NoteInput { title: string; body?: string; pinned?: boolean }

export interface Me {
  id: UserId;
  name: string; // "Samarth" | "Sanskriti"
  nickname: string; // "Samu" | "Sansu"
  partner: { id: UserId; name: string; nickname: string };
}

export interface Track {
  id: number;
  userId: UserId;
  name: string;
  emoji: string;
  color: string; // hex, e.g. "#f59e0b"
  sort: number;
}

export interface Task {
  id: number;
  userId: UserId;
  date: string; // YYYY-MM-DD
  title: string;
  trackId: number | null;
  estMinutes: number;
  priority: 1 | 2 | 3; // 1 = must do
  done: boolean;
  doneAt: number | null; // epoch ms
  createdAt: number;
}

export interface FocusSession {
  id: number;
  userId: UserId;
  date: string;
  minutes: number;
  trackId: number | null;
  taskId: number | null;
  note: string;
  createdAt: number;
}

export interface Checkin {
  userId: UserId;
  date: string;
  energy: number; // 1-5
  mood: number; // 1-5
  hours: number;
  wins: string;
  blockers: string;
  tomorrow: string;
}

export interface Milestone {
  id: number;
  goalId: number;
  title: string;
  done: boolean;
  sort: number;
}

export interface Goal {
  id: number;
  userId: UserId;
  trackId: number | null;
  title: string;
  description: string;
  targetDate: string | null;
  status: "active" | "done";
  createdAt: number;
  milestones: Milestone[];
  progress: number; // 0-100, from milestones (or 100 if status done)
}

export interface Deadline {
  id: number;
  title: string;
  date: string;
  who: UserId | "both";
  note: string;
  isEstimate: boolean;
  daysLeft: number; // relative to today in DUO_TZ, negative if past
}

export interface Cheer {
  id: number;
  fromUser: UserId;
  toUser: UserId;
  message: string;
  createdAt: number;
  seen: boolean;
}

export interface MemberStats {
  id: UserId;
  name: string;
  nickname: string;
  today: {
    tasksDone: number; tasksTotal: number; focusMinutes: number; checkedIn: boolean;
    goalsDone: number; goalsTotal: number; mission: string; dsaSolved: number; dsaTarget: number;
  };
  streak: number; // personal active-day streak
  weekFocusMinutes: number; // last 7 days incl. today
  weekTasksDone: number;
  xp: number;
  tracks: { id: number; name: string; emoji: string; color: string; weekMinutes: number; weekTasksDone: number }[];
  goals: { id: number; title: string; progress: number }[];
}

export interface Dashboard {
  date: string;
  team: {
    streak: number;
    bestStreak: number;
    xp: number;
    level: number;
    levelTitle: string;
    xpIntoLevel: number; // xp gained since current level started
    xpForNextLevel: number; // xp span of current level
    weekFocusMinutes: number;
    weekTasksDone: number;
    todayTasksDone: number;
    todayTasksTotal: number;
    heatmap: { date: string; samu: number; sansu: number }[]; // 84 days, intensity 0-4
  };
  members: Record<UserId, MemberStats>;
  deadlines: Deadline[]; // upcoming (daysLeft >= 0), soonest first, max 5
  quote: { text: string; author: string };
}

export interface ApiError {
  error: string;
}
