# DUO — Samu + Sansu vs The World

A private daily planner for two: Samarth (Samu) and Sanskriti (Sansu).
Plan the day, run focus sessions, check in each evening, track GSoC / LFX / Kaggle / work / study goals,
and watch one shared team score grow. Not a competition between you — the two of you against the world.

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

Running `npm run setup` again changes the passwords and signs out every open session.

## Scripts

| Command | What it does |
|---|---|
| `npm run setup` | Set or change both passwords |
| `npm run unlock` | Clear the lockout |
| `npm run backup` | Copy the database to `data/backups/` (safe while the app is running) |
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

- **Today** — tasks per track, carry-over of yesterday's unfinished, focus timer, evening check-in.
- **Duo** — team level & XP, shared streak, both of you side by side, 12-week heatmap, deadlines, daily quote, cheers.
- **Goals** — goals with milestones per track; peek at your partner's (read-only).
- **Deadlines** — shared countdowns. The seeded GSoC 2027 / LFX dates are *estimates* — check the official timelines and edit them.

## How it's built

Next.js 16 (App Router), React 19, Tailwind 4 and the SQLite engine built into Node — no database server and
only three runtime dependencies.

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
tests/e2e/               Playwright journeys: sign-in, isolation, tasks, focus, check-in, cheers, lockout, 360px layout
```

Scoring rules (streaks, XP, levels) are documented in `PLAN.md`.
