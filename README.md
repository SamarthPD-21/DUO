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

**A wrong password locks the whole site** (every page returns "This site is unavailable") for 15 minutes.
Locked yourselves out by a typo? Run `npm run unlock` on the server.

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `DUO_MAX_ATTEMPTS` | `1` | Wrong passwords allowed before the lock |
| `DUO_LOCK_MINUTES` | `15` | Lock duration |
| `DUO_TZ` | `Asia/Kolkata` | Timezone that decides "today" |
| `DUO_DATA_DIR` | `./data` | SQLite database + password hashes |
| `DUO_TRUST_PROXY` | unset | Set to `1` only behind a reverse proxy that overwrites `X-Forwarded-For`; the lock then applies per IP instead of site-wide |
| `DUO_SAMU_PASSWORD` / `DUO_SANSU_PASSWORD` | unset | Alternative to `npm run setup` (e.g. on a host) |

## What's inside

- **Today** — tasks per track, carry-over of yesterday's unfinished, focus timer, evening check-in.
- **Duo** — team level & XP, shared streak, both of you side by side, 12-week heatmap, deadlines, daily quote, cheers.
- **Goals** — goals with milestones per track; peek at your partner's (read-only).
- **Deadlines** — shared countdowns. The seeded GSoC 2027 / LFX dates are *estimates* — check the official timelines and edit them.

Stack: Next.js 16, React 19, Tailwind 4, built-in `node:sqlite` (no database server). See `PLAN.md` for the design.

```bash
npm test   # unit tests (stats, validation, auth lockout)
```
