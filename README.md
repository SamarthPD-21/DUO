# DUO — Samu + Sansu vs The World

A private daily planner for two: Samarth (Samu) and Sanskriti (Sansu), built phone first.
Set a mission for the day, break it into goals, tick off tasks and watch your wall of bricks fill up.
Run focus sessions, check in each evening, keep your timetables and notes in one shared space,
and grow one team score. Not a competition between you — the two of you against the world.

## First run

```bash
npm install
npm run setup      # asks for Samu's password, then Sansu's (hidden input, stored as scrypt hashes in data/auth.json)
npm run build
npm start          # http://localhost:3000
```

The site opens on a single password box. Samu's password logs in as Samu, Sansu's as Sansu.

**A wrong password locks the site for everyone who is not logged in** (every page returns
"This site is unavailable") for 15 minutes. If you are already logged in, you keep working.
Locked yourselves out by a typo? Run `npm run unlock` on the server.

To change your own password, use the key button at the top of the app: it asks for the current one and signs
you out on your other devices. Forgot it? Passwords are stored only as one-way hashes, so they can't be looked
up; on the machine running the app, `npm run reset-password samu` (or `sansu`) sets a new one for that person
only. Running `npm run setup` again resets both and signs everyone out.

## Scripts

| Command | What it does |
|---|---|
| `npm run setup` | Set both passwords (first run) |
| `npm run reset-password samu` | Forgot a password: set a new one for one person (`samu` or `sansu`) |
| `npm run unlock` | Clear the lockout |
| `npm run backup` | Copy the database to `data/backups/` (safe while the app is running) |
| `npm run check-dsa [samu\|sansu] [YYYY-MM-DD] [--json]` | Check Codeforces, LeetCode and app-recorded CodeChef submissions for a day |
| `npm test` | Unit and integration tests (Node test runner) |
| `npm run test:e2e` | End-to-end tests in a real browser against a production build (Playwright) |
| `npm run lint` | ESLint |

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `DUO_MAX_ATTEMPTS` | `1` | Wrong passwords allowed before the lock |
| `DUO_LOCK_MINUTES` | `15` | Lock duration |
| `DUO_TZ` | `Asia/Kolkata` | Timezone that decides "today" |
| `DUO_DATA_DIR` | `./data` | SQLite database, backups and password hashes |
| `DUO_TRUST_PROXY` | unset | Set to `1` only behind a reverse proxy that overwrites `X-Forwarded-For`; the lock then applies per IP instead of site-wide |
| `DUO_SAMU_PASSWORD` / `DUO_SANSU_PASSWORD` | unset | Alternative to `npm run setup` (e.g. on a host) |

## What's inside

- **Today** — a one-line mission, up to 8 goals for the day and tasks per track. Every goal and task is a brick;
  finishing them all wins the day. Also the focus timer and the evening check-in (tabs on a phone).
- **Us** — both walls stacked into one, each other's mission and goals (read-only), team level & XP, shared streak,
  12-week heatmap, cheers.
- **Shared** — class timetables (with what's on now and next) and shared notes
  (edits never silently overwrite each other). The seeded GSoC 2027 / LFX dates are *estimates* —
  check the official timelines and edit them.
- **DSA** — add your LeetCode, Codeforces and CodeChef handles and the day's problem target fills itself from
  your accepted solves (refreshed every 20 minutes, or on demand). Ratings and tiers, a team DSA streak,
  upcoming contests from all three judges with an "I'm in" toggle, a problem log with topic coverage and a
  revision queue (each problem comes back after 3, 7 and 21 days).
- **Plan** — one week for both of you: your time blocks, classes, contests and deadlines in a single agenda,
  plus long-term goals per program (GSoC, LFX, courses) and the deadlines list.

On a phone, use the browser's "Add to Home screen" for a full-screen app. Animations follow your system's
reduced-motion setting.

## How it's built

Next.js 16 (App Router), React 19, Tailwind 4, Motion for animation and the SQLite engine built into Node —
no database server and four runtime dependencies.

```
proxy.ts                 lockout + session gate in front of every request
lib/types.ts             the API contract shared by server and client
lib/server/
  db/                    connection, versioned migrations (PRAGMA user_version), typed rows
  repos/                 one module per table; every query is scoped to the signed-in person
  stats/                 dashboard: a few set-based queries + pure scoring functions
  auth.ts, http.ts       sessions, lockout, request helpers
app/api/**               thin route handlers: authenticate → validate → repository
app/(app)/**             pages; components/** for the UI, lib/client/** for data and timer hooks
tests/unit/              repositories, ownership, migrations, auth, scoring
tests/e2e/               Playwright journeys: sign-in, isolation, tasks, day goals, focus, check-in, cheers,
                         shared space, lockout, 360px layout
```

Scoring rules (streaks, XP, levels) are documented in `PLAN.md`.
