# Implementation Plan: DUO — Samarth & Sanskriti vs The World

## Overview

A private Next.js 16 app where exactly two people — **Samarth ("Samu")** and **Sanskriti ("Sansu")** — plan their days,
log focused work, track long-term goals (GSoC, LFX, Kaggle, work, studies) and see a shared **Team DUO** dashboard.
It is not a competition between them: every metric rolls up into one _team_ score — "us vs the world".
The only way in is a password. Samu's password logs in as Samu, Sansu's as Sansu, and a wrong password makes the
whole site inaccessible from that client for a lockout window.

## Requirements

- Password-only gate (no username). Password decides identity: `samu` or `sansu`.
- Wrong password ⇒ that client IP is locked; **every** route (pages, API, assets except Next internals) returns a bare
  403 "site unavailable" page until the lock expires. Defaults: 1 failed attempt allowed → lock 15 min
  (`DUO_MAX_ATTEMPTS`, `DUO_LOCK_MINUTES`).
- Unauthenticated (but not locked) visitors see only `/login`.
- Each person edits only their own tasks / focus logs / check-ins / goals / tracks; both can _view_ the partner's data on the Duo dashboard.
- Daily: tasks per day (tagged with a track), focus timer (pomodoro) that logs minutes, evening check-in.
- Long-term: goals with milestones + progress; shared deadlines with countdowns (GSoC, LFX, …) – seeded as _editable estimates_.
- Motivation: team streak, team XP/level, 12-week activity heatmap, rotating quotes, "cheer" notes to partner.
- Zero external services. Storage = built-in `node:sqlite` at `data/duo.db`. Timezone `Asia/Kolkata` (`DUO_TZ`).

## Architecture

```
proxy.ts                     Next 16 proxy (Node runtime): lockout + session gate for every request
lib/types.ts                 SHARED CONTRACT (written by lead, do not change shapes without updating both sides)
lib/server/config.ts         env + data/auth.json loading
lib/server/db.ts             node:sqlite singleton, migrations, seed
lib/server/auth.ts           scrypt verify, sessions, lockouts, getCurrentUser(), requireUser()
lib/server/stats.ts          streaks, XP, heatmap, dashboard aggregation
lib/server/validate.ts       tiny input validators
app/api/**/route.ts          JSON route handlers (contract below)
scripts/setup.mjs            `npm run setup` – prompts for both passwords (hidden), writes data/auth.json (scrypt hashes)
tests/*.test.ts              node:test (run via `node --test --experimental-strip-types`)

app/login/page.tsx           password gate UI
app/(app)/layout.tsx         authed shell: nav, greeting, cheer inbox
app/(app)/page.tsx           TODAY  – tasks, focus timer, check-in, team banner
app/(app)/goals/page.tsx     GOALS  – goals + milestones per track
app/(app)/duo/page.tsx       DUO    – "Us vs The World" team dashboard
app/(app)/deadlines/page.tsx DEADLINES – shared countdowns
components/**                client components
```

## Data model (SQLite)

| table          | columns                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------ | ----------------------------- |
| sessions       | token_hash TEXT PK, user_id TEXT, created_at INT, expires_at INT                                                                     |
| lockouts       | ip TEXT PK, failed INT, locked_until INT                                                                                             |
| tracks         | id INTEGER PK, user_id, name, emoji, color, sort                                                                                     |
| tasks          | id, user_id, date TEXT(YYYY-MM-DD), title, track_id NULL, est_minutes INT, priority INT(1-3), done INT, done_at INT NULL, created_at |
| focus_sessions | id, user_id, track_id NULL, task_id NULL, date, minutes INT, note, created_at                                                        |
| checkins       | user_id, date, energy INT 1-5, mood INT 1-5, hours REAL, wins, blockers, tomorrow, PK(user_id,date)                                  |
| goals          | id, user_id, track_id NULL, title, description, target_date NULL, status 'active'                                                    | 'done', created_at |
| milestones     | id, goal_id, title, done INT, sort                                                                                                   |
| deadlines      | id, title, date, who 'samu'                                                                                                          | 'sansu'            | 'both', note, is_estimate INT |
| cheers         | id, from_user, to_user, message, created_at, seen INT                                                                                |

Seed (first run only):

- samu tracks: 🏅 Kaggle (Expert → Master), 🌞 GSoC, 🐧 LFX, 💼 Work/Projects
- sansu tracks: 💼 Work, 📚 Studies, 🌞 GSoC, 🐧 LFX
- goals: samu "Kaggle Master", "Get selected for GSoC 2027", "Land an LFX mentorship"; sansu "Get selected for GSoC 2027",
  "Land an LFX mentorship", "Ace this semester" — each with 3-5 starter milestones.
- deadlines (is_estimate=1, user verifies): GSoC 2027 orgs announced (~2027-02-20), GSoC 2027 contributor applications open (~2027-03-16) / close (~2027-03-31), LFX Spring 2027 applications close (~2027-02-10).

## API contract (all JSON, all under `/api`, cookie `duo_session`)

Mutating requests must send header `x-duo: 1` (CSRF guard, together with SameSite=Strict cookie). Errors: `{ error: string }` with 400/401/403/404.

| Method & path                                                | Body / query                                            | Response                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| POST /api/login                                              | `{password}`                                            | 200 `{user: Me}` + cookie · 403 `{error:"locked"}` (and IP now locked)               |
| POST /api/logout                                             | –                                                       | 200 `{ok:true}`                                                                      |
| GET /api/me                                                  | –                                                       | `Me`                                                                                 |
| GET /api/tracks                                              | –                                                       | `Track[]` (mine)                                                                     |
| POST /api/tracks · PATCH/DELETE /api/tracks/[id]             | `{name,emoji,color}`                                    | `Track` / `{ok}`                                                                     |
| GET /api/tasks?date=                                         |                                                         | `Task[]` (mine, that date)                                                           |
| POST /api/tasks                                              | `{date,title,trackId?,estMinutes?,priority?}`           | `Task`                                                                               |
| PATCH /api/tasks/[id]                                        | partial `{title,done,trackId,estMinutes,priority,date}` | `Task`                                                                               |
| DELETE /api/tasks/[id]                                       |                                                         | `{ok}`                                                                               |
| POST /api/tasks/carry-over                                   | `{from,to}`                                             | `{moved:number}` (my undone tasks)                                                   |
| GET /api/focus?date=                                         |                                                         | `FocusSession[]`                                                                     |
| POST /api/focus                                              | `{date,minutes,trackId?,taskId?,note?}`                 | `FocusSession`                                                                       |
| GET /api/checkins/[date]                                     |                                                         | `Checkin \| null`                                                                    |
| PUT /api/checkins/[date]                                     | `Omit<Checkin,'userId'\|'date'>`                        | `Checkin`                                                                            |
| GET /api/goals                                               |                                                         | `Goal[]` (mine, with milestones, progress) ; `?user=partner` → partner's (read-only) |
| POST /api/goals · PATCH/DELETE /api/goals/[id]               | `{title,description?,trackId?,targetDate?,status?}`     | `Goal` / `{ok}`                                                                      |
| POST /api/goals/[id]/milestones                              | `{title}`                                               | `Milestone`                                                                          |
| PATCH/DELETE /api/milestones/[id]                            | `{title?,done?}`                                        | `Milestone` / `{ok}`                                                                 |
| GET /api/deadlines · POST · PATCH/DELETE /api/deadlines/[id] | `{title,date,who,note?,isEstimate?}`                    | `Deadline[]` / `Deadline` / `{ok}`                                                   |
| GET /api/cheers                                              |                                                         | `Cheer[]` received, newest first (limit 20)                                          |
| POST /api/cheers                                             | `{message}` (≤280 chars)                                | `Cheer` (to partner)                                                                 |
| POST /api/cheers/[id]/seen                                   |                                                         | `{ok}`                                                                               |
| GET /api/dashboard?date=                                     |                                                         | `Dashboard`                                                                          |

### Scoring rules (lib/server/stats.ts)

- A person's day is **active** if: ≥1 task done OR ≥25 focus minutes OR a check-in exists.
- **Team streak** = consecutive days, ending today (or yesterday if today not yet active for both), where _both_ were active.
- **XP** = 10 × tasks done + 1 × focus minute ÷ 5 (floor) + 15 × check-ins + 50 × milestones done. Team XP = sum.
- **Level** = floor(sqrt(teamXP / 100)) + 1; titles: 1 Spark, 2 Ignite, 4 Momentum, 7 Unstoppable, 10 World-Class, 15 Legends.
- Heatmap: last 84 days, per day `{date, samu, sansu}` intensity 0-4 from (tasks done×10 + focus minutes).

## Implementation Steps

### Phase 1 — Backend

1. `lib/server/config.ts`, `db.ts` (migrations + seed, WAL, foreign keys) — Risk: Low
2. `scripts/setup.mjs` + `npm run setup` (hidden prompt, confirm, distinct passwords, scrypt N=2^15) — Risk: Low
3. `lib/server/auth.ts` + `proxy.ts` (lockout before anything else; constant-time compare; session token = 32 random bytes, SHA-256 stored; 30-day cookie, HttpOnly, SameSite=Strict, Secure in prod) — Risk: **High**
4. All route handlers per contract, ownership enforced in SQL `WHERE user_id = ?` — Risk: Medium
5. `lib/server/stats.ts` + `/api/dashboard` — Risk: Medium
6. `tests/` for auth/lockout, ownership, stats — Risk: Low

### Phase 2 — Frontend

1. `/login` gate: single password field, dramatic "DUO" brand, on 403 → `window.location.reload()` (proxy then serves the locked page).
2. `(app)` shell: top nav (Today · Duo · Goals · Deadlines), greeting "Good morning, Samu ☀️", logout, cheer bell.
3. Today: date switcher, add-task form (track select, est, priority), task list w/ checkbox, carry-over yesterday, focus timer (25/50 presets, start/pause/finish → POST /api/focus), check-in form, team banner (streak, level, today's combined progress).
4. Duo: big team level/XP bar, streak flame, side-by-side member cards (cooperative wording: "Samu brought 3 tasks", never "winning"), heatmap, track breakdown, upcoming deadlines, quote, send cheer.
5. Goals & Deadlines CRUD pages.
6. Mobile-first, dark theme, warm accent colors per person (Samu = amber, Sansu = rose, Team = violet).

### Phase 3 — Integration & review

- Build + lint + tests, code review + security pass, browser verification of login/lockout/today/duo flows.

## Testing Strategy

- Unit: stats (streak edges, level), validators.
- Integration: login ok/wrong/locked, cookie gate, cross-user edit attempt returns 404.
- E2E (manual/Reticle): login as each user, add+complete task, run focus, check-in, see dashboard update.

## Risks & Mitigations

- **Locking yourself out by typo** → lock is per-IP and time-boxed; `npm run unlock` clears lockouts.
- **IP behind proxy** → only trust `x-forwarded-for` when `DUO_TRUST_PROXY=1`.
- **node:sqlite in proxy** → proxy is Node runtime in Next 16; verify in `node_modules/next/dist/docs`.
- **Estimated deadlines may be wrong** → flagged "estimate – verify" in UI and editable.

## Success Criteria

- [ ] Wrong password ⇒ entire site 403 for lock window; right passwords land on the correct person.
- [ ] Each person can only modify their own data.
- [ ] `npm run build`, `npm run lint`, `npm test` pass.
- [ ] Duo dashboard reflects both people's activity as one team.
