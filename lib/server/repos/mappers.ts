import type {
  Cheer,
  ClassSlot,
  Checkin,
  DayGoal,
  DayPlan,
  Deadline,
  FocusSession,
  Goal,
  Milestone,
  Note,
  Task,
  Track,
} from "../../types";
import type {
  CheerRow,
  ClassRow,
  CheckinRow,
  DayGoalRow,
  DayPlanRow,
  DeadlineRow,
  FocusRow,
  GoalRow,
  NoteRow,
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

export function toDayGoal(row: DayGoalRow): DayGoal {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    title: row.title,
    trackId: row.track_id,
    done: row.done === 1,
    doneAt: row.done_at,
    sort: row.sort,
    createdAt: row.created_at,
  };
}

export function toDayPlan(row: DayPlanRow, goals: DayGoal[] = []): DayPlan {
  return { userId: row.user_id, date: row.date, mission: row.mission, goals };
}

export function toClass(row: ClassRow): ClassSlot {
  return {
    id: row.id,
    title: row.title,
    weekday: row.weekday,
    start: row.start_time,
    end: row.end_time,
    location: row.location,
    who: row.who,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    pinned: row.pinned === 1,
    version: row.version,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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
