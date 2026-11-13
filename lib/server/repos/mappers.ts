import type {
  Cheer,
  Checkin,
  Deadline,
  FocusSession,
  Goal,
  Milestone,
  Task,
  Track,
} from "../../types";
import type {
  CheerRow,
  CheckinRow,
  DeadlineRow,
  FocusRow,
  GoalRow,
  MilestoneRow,
  TaskRow,
  TrackRow,
} from "../db/rows";
import { daysBetween, todayInTz } from "../time";

export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    title: row.title,
    trackId: row.track_id,
    estMinutes: row.est_minutes,
    priority: row.priority,
    done: row.done === 1,
    doneAt: row.done_at,
    createdAt: row.created_at,
  };
}

export function toTrack(row: TrackRow): Track {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    emoji: row.emoji,
    color: row.color,
    sort: row.sort,
  };
}

export function toFocus(row: FocusRow): FocusSession {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    minutes: row.minutes,
    trackId: row.track_id,
    taskId: row.task_id,
    note: row.note,
    createdAt: row.created_at,
  };
}

export function toCheckin(row: CheckinRow): Checkin {
  return {
    userId: row.user_id,
    date: row.date,
    energy: row.energy,
    mood: row.mood,
    hours: row.hours,
    wins: row.wins,
    blockers: row.blockers,
    tomorrow: row.tomorrow,
  };
}

export function toMilestone(row: MilestoneRow): Milestone {
  return {
    id: row.id,
    goalId: row.goal_id,
    title: row.title,
    done: row.done === 1,
    sort: row.sort,
  };
}

export function toGoal(row: GoalRow, milestones: Milestone[] = []): Goal {
  return {
    id: row.id,
    userId: row.user_id,
    trackId: row.track_id,
    title: row.title,
    description: row.description,
    targetDate: row.target_date,
    status: row.status,
    createdAt: row.created_at,
    milestones,
    progress: goalProgress(
      row.status,
      milestones.filter((item) => item.done).length,
      milestones.length,
    ),
  };
}

export function goalProgress(
  status: "active" | "done",
  done: number,
  total: number,
): number {
  if (status === "done") return 100;
  if (total === 0) return 0;
  return Math.round((100 * done) / total);
}

export function toDeadline(row: DeadlineRow, today = todayInTz()): Deadline {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    who: row.who,
    note: row.note,
    isEstimate: row.is_estimate === 1,
    daysLeft: daysBetween(today, row.date),
  };
}

export function toCheer(row: CheerRow): Cheer {
  return {
    id: row.id,
    fromUser: row.from_user,
    toUser: row.to_user,
    message: row.message,
    createdAt: row.created_at,
    seen: row.seen === 1,
  };
}
