import type { SQLOutputValue } from "node:sqlite";

/** The version 6 tables, their columns, and where each lands in the planner. */
export const tables = [
  "sessions",
  "lockouts",
  "tracks",
  "tasks",
  "focus_sessions",
  "checkins",
  "goals",
  "milestones",
  "deadlines",
  "cheers",
  "day_plans",
  "day_goals",
  "classes",
  "notes",
  "app_meta",
  "judge_handles",
  "judge_attempts",
  "judge_stats",
  "judge_solves",
  "dsa_settings",
  "problem_log",
  "contests",
  "contest_plans",
  "time_blocks",
] as const;
export const columns: Record<(typeof tables)[number], string> = {
  sessions: "token_hash,user_id,created_at,expires_at",
  lockouts: "ip,failed,locked_until",
  tracks: "id,user_id,name,emoji,color,sort",
  tasks: "id,user_id,date,title,track_id,est_minutes,priority,done,done_at,created_at",
  focus_sessions: "id,user_id,track_id,task_id,date,minutes,note,created_at",
  checkins: "user_id,date,energy,mood,hours,wins,blockers,tomorrow",
  goals: "id,user_id,track_id,title,description,target_date,status,created_at",
  milestones: "id,goal_id,title,done,sort",
  deadlines: "id,title,date,who,note,is_estimate",
  cheers: "id,from_user,to_user,message,created_at,seen",
  day_plans: "user_id,date,mission",
  day_goals: "id,user_id,date,title,track_id,done,done_at,sort,created_at",
  classes: "id,title,weekday,start_time,end_time,location,who,note,created_by,created_at",
  notes: "id,title,body,pinned,version,created_by,updated_by,created_at,updated_at",
  app_meta: "key,value",
  judge_handles: "user_id,platform,handle,updated_at",
  judge_attempts: "user_id,platform,last_attempt_at",
  judge_stats:
    "user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,rank_label,contests",
  judge_solves: "user_id,platform,problem_key,title,url,difficulty,solved_at,date",
  dsa_settings: "user_id,daily_target",
  problem_log:
    "id,user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,revisit_on,created_at",
  contests: "id,platform,name,url,starts_at,duration_s,fetched_at",
  contest_plans: "user_id,contest_id",
  time_blocks: "id,user_id,date,start_time,end_time,title,track_id,kind,done,created_at",
};

export type Table = (typeof tables)[number];
export type Row = Record<string, SQLOutputValue>;
export const users = ["samu", "sansu"] as const;
export const names: Partial<Record<Table, string>> = {
  day_goals: "tasks",
  focus_sessions: "focus",
  day_plans: "intentions",
  time_blocks: "blocks",
  app_meta: "meta",
};
