import { all, getDb } from "../db";
import type { DeadlineRow } from "../db/rows";
import type { UserId } from "../../types";
import {
  CHECKIN_XP,
  FOCUS_XP_MINUTES_PER_POINT,
  MILESTONE_XP,
  TASK_XP,
} from "../constants";
import { listCountedDsaSolves } from "../dsa-solves";

export interface ActivityRow {
  user_id: UserId;
  date: string;
  tasks_done: number;
  tasks_total: number;
  dsa_solved: number;
  focus_minutes: number;
  checked_in: number;
  goals_done: number;
  goals_total: number;
}

export interface MissionRow { user_id: UserId; mission: string }
export interface DsaTargetRow { user_id: UserId; daily_target: number }

export interface XpRow {
  user_id: UserId;
  xp: number;
}

export interface TrackStatRow {
  id: number;
  user_id: UserId;
  name: string;
  emoji: string;
  color: string;
  week_minutes: number;
  week_tasks_done: number;
}

export interface GoalStatRow {
  id: number;
  user_id: UserId;
  title: string;
  status: "active" | "done";
  total: number;
  done: number;
}

export interface DashboardData {
  activity: ActivityRow[];
  xp: XpRow[];
  tracks: TrackStatRow[];
  goals: GoalStatRow[];
  deadlines: DeadlineRow[];
  missions: MissionRow[];
  dsaTargets: DsaTargetRow[];
}

export function loadDashboardData(weekStart: string, today: string): DashboardData {
  const db = getDb();
  const activity = all<ActivityRow>(
    db,
    `SELECT user_id,date,
       SUM(tasks_done) tasks_done,
       SUM(tasks_total) tasks_total,
       SUM(dsa_solved) dsa_solved,
       SUM(focus_minutes) focus_minutes,
       MAX(checked_in) checked_in,
       SUM(goals_done) goals_done,
       SUM(goals_total) goals_total
     FROM (
       SELECT user_id,date,
         SUM(CASE WHEN done=1 THEN 1 ELSE 0 END) tasks_done,
         COUNT(*) tasks_total,
         0 dsa_solved,
         0 focus_minutes,
         0 checked_in,
         0 goals_done,
         0 goals_total
       FROM tasks
       GROUP BY user_id,date
       UNION ALL
       SELECT user_id,date,0,0,0,SUM(minutes),0,0,0
       FROM focus_sessions
       GROUP BY user_id,date
       UNION ALL
       SELECT user_id,date,0,0,0,0,1,0,0
       FROM checkins
       GROUP BY user_id,date
       UNION ALL
       SELECT user_id,date,0,0,0,0,0,
         SUM(CASE WHEN done=1 THEN 1 ELSE 0 END),COUNT(*)
       FROM day_goals
       GROUP BY user_id,date
     )
     GROUP BY user_id,date`,
  );
  const activityByDay = new Map(
    activity.map((row) => [`${row.user_id}:${row.date}`, row]),
  );
  const countedDsaSolves = listCountedDsaSolves(today);
  for (const solve of countedDsaSolves) {
    const key = `${solve.user_id}:${solve.date}`;
    let row = activityByDay.get(key);
    if (!row) {
      row = {
        user_id: solve.user_id,
        date: solve.date,
        tasks_done: 0,
        tasks_total: 0,
        dsa_solved: 0,
        focus_minutes: 0,
        checked_in: 0,
        goals_done: 0,
        goals_total: 0,
      };
      activityByDay.set(key, row);
    }
    row.dsa_solved++;
  }
  const xp = all<XpRow>(
    db,
    `SELECT user_id,SUM(points) xp
     FROM (
       SELECT user_id,COUNT(*)*${TASK_XP} points
       FROM tasks
       WHERE done=1
       GROUP BY user_id
       UNION ALL
       SELECT user_id,CAST(SUM(minutes)/${FOCUS_XP_MINUTES_PER_POINT} AS INTEGER)
       FROM focus_sessions
       GROUP BY user_id
       UNION ALL
       SELECT user_id,COUNT(*)*${CHECKIN_XP}
       FROM checkins
       GROUP BY user_id
       UNION ALL
       SELECT g.user_id,COUNT(*)*${MILESTONE_XP}
       FROM milestones m
       JOIN goals g ON g.id=m.goal_id
       WHERE m.done=1
       GROUP BY g.user_id
       UNION ALL
       SELECT user_id,COUNT(*)*3
       FROM day_goals
       WHERE done=1
       GROUP BY user_id
     )
     GROUP BY user_id`,
  );
  const xpByUser = new Map(xp.map((row) => [row.user_id, row.xp]));
  for (const solve of countedDsaSolves) {
    xpByUser.set(solve.user_id, (xpByUser.get(solve.user_id) ?? 0) + 5);
  }
  const countedXp = [...xpByUser.entries()].map(([user_id, xp]) => ({ user_id, xp }));
  const tracks = all<TrackStatRow>(
    db,
    `SELECT t.id,t.user_id,t.name,t.emoji,t.color,
       COALESCE(f.minutes,0) week_minutes,
       COALESCE(k.tasks_done,0) week_tasks_done
     FROM tracks t
     LEFT JOIN (
       SELECT user_id,track_id,SUM(minutes) minutes
       FROM focus_sessions
       WHERE date BETWEEN ? AND ?
       GROUP BY user_id,track_id
     ) f ON f.user_id=t.user_id AND f.track_id=t.id
     LEFT JOIN (
       SELECT user_id,track_id,COUNT(*) tasks_done
       FROM tasks
       WHERE done=1 AND date BETWEEN ? AND ?
       GROUP BY user_id,track_id
     ) k ON k.user_id=t.user_id AND k.track_id=t.id
     ORDER BY t.user_id,t.sort,t.id`,
    weekStart,
    today,
    weekStart,
    today,
  );
  const goals = all<GoalStatRow>(
    db,
    `SELECT g.id,g.user_id,g.title,g.status,
       COUNT(m.id) total,COALESCE(SUM(m.done),0) done
     FROM goals g
     LEFT JOIN milestones m ON m.goal_id=g.id
     GROUP BY g.id
     ORDER BY g.user_id,g.created_at,g.id`,
  );
  const deadlines = all<DeadlineRow>(
    db,
    `SELECT id,title,date,who,note,is_estimate
     FROM deadlines
     WHERE date>=?
     ORDER BY date,id
     LIMIT 5`,
    today,
  );
  const missions = all<MissionRow>(db, "SELECT user_id,mission FROM day_plans WHERE date=?", today);
  const dsaTargets = all<DsaTargetRow>(db, "SELECT user_id,daily_target FROM dsa_settings");
  return {
    activity: [...activityByDay.values()],
    xp: countedXp,
    tracks,
    goals,
    deadlines,
    missions,
    dsaTargets,
  };
}
