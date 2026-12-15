import type { UserId } from "../../types";

export interface SessionRow {
  token_hash: string;
  user_id: UserId;
  created_at: number;
  expires_at: number;
}
export interface LockoutRow {
  ip: string;
  failed: number;
  locked_until: number;
}
export interface TrackRow {
  id: number;
  user_id: UserId;
  name: string;
  emoji: string;
  color: string;
  sort: number;
}
export interface TaskRow {
  id: number;
  user_id: UserId;
  date: string;
  title: string;
  track_id: number | null;
  est_minutes: number;
  priority: 1 | 2 | 3;
  done: number;
  done_at: number | null;
  created_at: number;
}
export interface FocusRow {
  id: number;
  user_id: UserId;
  track_id: number | null;
  task_id: number | null;
  date: string;
  minutes: number;
  note: string;
  created_at: number;
}
export interface CheckinRow {
  user_id: UserId;
  date: string;
  energy: number;
  mood: number;
  hours: number;
  wins: string;
  blockers: string;
  tomorrow: string;
}
export interface GoalRow {
  id: number;
  user_id: UserId;
  track_id: number | null;
  title: string;
  description: string;
  target_date: string | null;
  status: "active" | "done";
  created_at: number;
}
export interface MilestoneRow {
  id: number;
  goal_id: number;
  title: string;
  done: number;
  sort: number;
}
export interface DeadlineRow {
  id: number;
  title: string;
  date: string;
  who: UserId | "both";
  note: string;
  is_estimate: number;
}
export interface CheerRow {
  id: number;
  from_user: UserId;
  to_user: UserId;
  message: string;
  created_at: number;
  seen: number;
}
export interface DayPlanRow {
  user_id: UserId;
  date: string;
  mission: string;
}
export interface DayGoalRow {
  id: number;
  user_id: UserId;
  date: string;
  title: string;
  track_id: number | null;
  done: number;
  done_at: number | null;
  sort: number;
  created_at: number;
}
export interface ClassRow {
  id: number;
  title: string;
  weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  start_time: string;
  end_time: string;
  location: string;
  who: UserId | "both";
  note: string;
  created_by: UserId;
  created_at: number;
}
export interface NoteRow {
  id: number;
  title: string;
  body: string;
  pinned: number;
  version: number;
  created_by: UserId;
  updated_by: UserId;
  created_at: number;
  updated_at: number;
}
export interface CountRow {
  n: number;
}
