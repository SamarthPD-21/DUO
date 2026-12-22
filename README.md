# DUO — A day for two

A private daily planner for Samarth (Samu) and Sanskriti (Sansu).

## Fresh install

```bash
npm install
npm run setup      # asks for both passwords and stores credentials in planner.db
npm run build
npm start          # http://localhost:3000
```

The site opens on a single password box. Samu's password logs in as Samu, Sansu's as Sansu.

**A wrong password locks the site for everyone who is not logged in** (every page returns
"This site is unavailable") for 15 minutes. If you are already logged in, you keep working.
Locked yourselves out by a typo? Run `npm run unlock` on the server.

To change your password, open your account by selecting your name, then choose **Change password**.
This asks for your current password and signs out your other devices. For a forgotten password,
run `npm run reset-password samu` (or `sansu`) on the machine running the app.
To replace both passwords and sign out everyone, use `npm run setup -- --replace-credentials`.

## Scripts

| Command                                                 | What it does                                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run setup`                                         | Set both passwords (first run)                                             |
| `npm run sync`                                          | Refresh judge data and contest feeds for both people                       |
| `npm run reset-password samu`                           | Forgot a password: set a new one for one person (`samu` or `sansu`)        |
| `npm run unlock`                                        | Clear the lockout                                                          |
| `npm run backup`                                        | Copy the database to `data/backups/` (safe while the app is running)       |
| `npm run check-dsa [samu\|sansu] [YYYY-MM-DD] [--json]` | Check Codeforces, LeetCode and app-recorded CodeChef submissions for a day |
| `npm test`                                              | Server and logic tests; `npm test -- planner` runs just one                |
| `npm run test:e2e`                                      | End-to-end tests in a real browser against a production build (Playwright) |
| `npm run lint` · `typecheck` · `format:check`           | Code checks                                                                |

## Settings (environment variables)

| Variable                                   | Default        | Meaning                                      |
| ------------------------------------------ | -------------- | -------------------------------------------- |
| `DUO_LOCK_MINUTES`                         | `15`           | Lock duration                                |
| `DUO_TZ`                                   | `Asia/Kolkata` | Timezone that decides "today"                |
| `DUO_DATA_DIR`                             | `./data`       | SQLite database, backups and password hashes |
| `DUO_SAMU_PASSWORD` / `DUO_SANSU_PASSWORD` | unset          | Supply passwords to setup                    |

## What's inside

- **Today** — both people's progress and the latest message in one card, then your appointments, task list and
  focus timer, and a chart of the week you had together. Chat, set an intention and check in from here.
- **Practice** — track a daily solve target, connect LeetCode, Codeforces or CodeChef,
  log and review problems, see four weeks of activity, and plan to enter contests together.
- **Week** — see both schedules, find a free time to study together, and manage classes,
  deadlines, goals and shared notes.

There is also a phone app for iPhone and Android in [`mobile/`](mobile/README.md). It uses the same server
and data, rings a chime when a focus timer ends, and notifies you of cheers. Without it, on a phone,
use the browser's "Add to Home screen" for a full-screen app. Animations follow your system's
reduced-motion setting.

## How it's built

Next.js 16 (App Router), React 19, Tailwind 4, Motion for animation and the SQLite engine built into Node —
no database server and four runtime dependencies.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the folders, how data moves and how to change the database.
