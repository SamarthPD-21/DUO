const v5Schema = `
CREATE TABLE IF NOT EXISTS judge_handles (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef')),
  handle TEXT NOT NULL CHECK(
    length(handle) BETWEEN 1 AND 40
    AND handle GLOB '[A-Za-z0-9]*'
    AND handle NOT GLOB '*[^A-Za-z0-9_.-]*'
  ),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(user_id,platform)
);
CREATE TABLE IF NOT EXISTS judge_attempts (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef')),
  last_attempt_at INTEGER NOT NULL,
  PRIMARY KEY(user_id,platform)
);
CREATE TABLE IF NOT EXISTS judge_stats (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef')),
  fetched_at INTEGER NOT NULL,
  ok INTEGER NOT NULL CHECK(ok IN (0,1)),
  error TEXT CHECK(error IS NULL OR length(error) <= 500),
  solved INTEGER NOT NULL DEFAULT 0 CHECK(solved >= 0),
  easy INTEGER CHECK(easy IS NULL OR easy >= 0),
  medium INTEGER CHECK(medium IS NULL OR medium >= 0),
  hard INTEGER CHECK(hard IS NULL OR hard >= 0),
  rating INTEGER,
  max_rating INTEGER,
  rank_label TEXT CHECK(rank_label IS NULL OR length(rank_label) <= 80),
  contests INTEGER CHECK(contests IS NULL OR contests >= 0),
  PRIMARY KEY(user_id,platform)
);
CREATE TABLE IF NOT EXISTS judge_solves (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef')),
  problem_key TEXT NOT NULL CHECK(length(problem_key) BETWEEN 1 AND 200),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  url TEXT,
  difficulty TEXT,
  solved_at INTEGER NOT NULL,
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  UNIQUE(user_id,platform,problem_key)
);
CREATE TABLE IF NOT EXISTS dsa_settings (
  user_id TEXT PRIMARY KEY CHECK(user_id IN ('samu','sansu')),
  daily_target INTEGER NOT NULL DEFAULT 3 CHECK(daily_target BETWEEN 1 AND 20)
);
CREATE TABLE IF NOT EXISTS problem_log (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
  url TEXT NOT NULL CHECK(
    length(url) <= 400 AND (
      url = '' OR url GLOB 'http://*' OR url GLOB 'https://*'
    )
  ),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef','other')),
  difficulty TEXT NOT NULL CHECK(difficulty IN ('easy','medium','hard','unknown')),
  topics TEXT NOT NULL DEFAULT '' CHECK(length(topics) <= 200),
  notes TEXT NOT NULL DEFAULT '' CHECK(length(notes) <= 4000),
  solved_on TEXT NOT NULL CHECK(
    solved_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(solved_on, '+0 days') IS NOT NULL
    AND date(solved_on, '+0 days') = solved_on
  ),
  revisit_stage INTEGER NOT NULL DEFAULT 0 CHECK(revisit_stage BETWEEN 0 AND 3),
  revisit_on TEXT CHECK(
    revisit_on IS NULL OR (
      revisit_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
      AND date(revisit_on, '+0 days') IS NOT NULL
      AND date(revisit_on, '+0 days') = revisit_on
    )
  ),
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contests (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 100),
  platform TEXT NOT NULL CHECK(platform IN ('leetcode','codeforces','codechef')),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 200),
  url TEXT NOT NULL CHECK(length(url) <= 400),
  starts_at INTEGER NOT NULL,
  duration_s INTEGER NOT NULL CHECK(duration_s >= 0),
  fetched_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contest_plans (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,contest_id)
);
CREATE TABLE IF NOT EXISTS time_blocks (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  start_time TEXT NOT NULL CHECK(start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  end_time TEXT NOT NULL CHECK(end_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
  track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK(kind IN ('focus','dsa','class','other')),
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
  created_at INTEGER NOT NULL,
  CHECK(start_time < end_time),
  CHECK(substr(start_time,1,2) BETWEEN '00' AND '23'),
  CHECK(substr(end_time,1,2) BETWEEN '00' AND '23')
);
CREATE INDEX IF NOT EXISTS judge_solves_user_date ON judge_solves(user_id,date);
CREATE INDEX IF NOT EXISTS judge_solves_date ON judge_solves(date);
CREATE UNIQUE INDEX IF NOT EXISTS problem_log_user_url_solved
  ON problem_log(user_id,url,solved_on) WHERE url <> '';
CREATE INDEX IF NOT EXISTS problem_log_user_solved ON problem_log(user_id,solved_on);
CREATE INDEX IF NOT EXISTS problem_log_solved ON problem_log(solved_on);
CREATE INDEX IF NOT EXISTS problem_log_user_revisit ON problem_log(user_id,revisit_on);
CREATE INDEX IF NOT EXISTS contests_starts_at ON contests(starts_at);
CREATE INDEX IF NOT EXISTS contest_plans_contest ON contest_plans(contest_id);
CREATE INDEX IF NOT EXISTS time_blocks_user_date ON time_blocks(user_id,date);
CREATE INDEX IF NOT EXISTS time_blocks_date ON time_blocks(date);
`;

export const schema = `
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE lockouts (
  ip TEXT PRIMARY KEY,
  failed INTEGER NOT NULL CHECK(failed >= 0),
  locked_until INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE tracks (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
  emoji TEXT NOT NULL CHECK(length(emoji) BETWEEN 1 AND 16),
  color TEXT NOT NULL CHECK(length(color) = 7),
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  est_minutes INTEGER NOT NULL DEFAULT 25 CHECK(est_minutes > 0),
  priority INTEGER NOT NULL DEFAULT 2 CHECK(priority IN (1,2,3)),
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
  done_at INTEGER,
  created_at INTEGER NOT NULL,
  CHECK((done = 0 AND done_at IS NULL) OR (done = 1 AND done_at IS NOT NULL))
);
CREATE TABLE focus_sessions (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  minutes INTEGER NOT NULL CHECK(minutes > 0),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 1000),
  created_at INTEGER NOT NULL
);
CREATE TABLE checkins (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  energy INTEGER NOT NULL CHECK(energy BETWEEN 1 AND 5),
  mood INTEGER NOT NULL CHECK(mood BETWEEN 1 AND 5),
  hours REAL NOT NULL CHECK(hours BETWEEN 0 AND 24),
  wins TEXT NOT NULL DEFAULT '' CHECK(length(wins) <= 2000),
  blockers TEXT NOT NULL DEFAULT '' CHECK(length(blockers) <= 2000),
  tomorrow TEXT NOT NULL DEFAULT '' CHECK(length(tomorrow) <= 2000),
  PRIMARY KEY(user_id,date)
);
CREATE TABLE goals (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 2000),
  target_date TEXT CHECK(
    target_date IS NULL OR (
      target_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
      AND date(target_date, '+0 days') IS NOT NULL
      AND date(target_date, '+0 days') = target_date
    )
  ),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','done')),
  created_at INTEGER NOT NULL
);
CREATE TABLE milestones (
  id INTEGER PRIMARY KEY,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE deadlines (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  who TEXT NOT NULL CHECK(who IN ('samu','sansu','both')),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 2000),
  is_estimate INTEGER NOT NULL DEFAULT 0 CHECK(is_estimate IN (0,1))
);
CREATE TABLE cheers (
  id INTEGER PRIMARY KEY,
  from_user TEXT NOT NULL CHECK(from_user IN ('samu','sansu')),
  to_user TEXT NOT NULL CHECK(to_user IN ('samu','sansu')),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 280),
  created_at INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0 CHECK(seen IN (0,1)),
  CHECK(from_user <> to_user)
);
CREATE TABLE day_plans (
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  mission TEXT NOT NULL DEFAULT '' CHECK(length(mission) <= 140),
  PRIMARY KEY(user_id,date)
);
CREATE TABLE day_goals (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL CHECK(user_id IN ('samu','sansu')),
  date TEXT NOT NULL CHECK(
    date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  ),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  track_id INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
  done_at INTEGER,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  CHECK((done = 0 AND done_at IS NULL) OR (done = 1 AND done_at IS NOT NULL))
);
CREATE TABLE classes (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
  weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7),
  start_time TEXT NOT NULL CHECK(start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  end_time TEXT NOT NULL CHECK(end_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  location TEXT NOT NULL DEFAULT '' CHECK(length(location) <= 80),
  who TEXT NOT NULL CHECK(who IN ('samu','sansu','both')),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 500),
  created_by TEXT NOT NULL CHECK(created_by IN ('samu','sansu')),
  created_at INTEGER NOT NULL,
  CHECK(start_time < end_time),
  CHECK(substr(start_time,1,2) BETWEEN '00' AND '23'),
  CHECK(substr(end_time,1,2) BETWEEN '00' AND '23')
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  body TEXT NOT NULL DEFAULT '' CHECK(length(body) <= 20000),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  created_by TEXT NOT NULL CHECK(created_by IN ('samu','sansu')),
  updated_by TEXT NOT NULL CHECK(updated_by IN ('samu','sansu')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
${v5Schema}
CREATE INDEX tasks_user_date ON tasks(user_id,date);
CREATE INDEX tasks_track_id ON tasks(track_id);
CREATE INDEX tasks_user_done_date ON tasks(user_id,date) WHERE done=1;
CREATE INDEX focus_user_date ON focus_sessions(user_id,date);
CREATE INDEX focus_track_id ON focus_sessions(track_id);
CREATE INDEX focus_task_id ON focus_sessions(task_id);
CREATE INDEX goals_user_id ON goals(user_id);
CREATE INDEX goals_user_created ON goals(user_id,created_at,id);
CREATE INDEX goals_track_id ON goals(track_id);
CREATE INDEX milestones_goal_id ON milestones(goal_id,sort,id);
CREATE INDEX cheers_to_created ON cheers(to_user,created_at);
CREATE INDEX day_goals_user_date ON day_goals(user_id,date);
CREATE INDEX day_goals_date ON day_goals(date);
CREATE INDEX day_plans_date ON day_plans(date);
CREATE INDEX day_goals_track_id ON day_goals(track_id);
CREATE INDEX classes_weekday_start ON classes(weekday,start_time);
CREATE INDEX notes_pinned_updated ON notes(pinned DESC,updated_at DESC);
CREATE INDEX sessions_expires ON sessions(expires_at);
`;
