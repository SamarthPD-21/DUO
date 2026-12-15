/** Tables added by version 5 of the old app, created on top of the original tables. */
export const v5Schema = `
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
