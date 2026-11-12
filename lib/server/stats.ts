import { getDb } from "./db";
import { TZ } from "./config";
import type { Dashboard, UserId } from "../types";
export function todayInTz(now = new Date(), timeZone = TZ): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const ids: UserId[] = ["samu", "sansu"];
function active(user: UserId, date: string): boolean {
  const db = getDb();
  const task = Number(
    (db.prepare(
      "SELECT COUNT(*) n FROM tasks WHERE user_id=? AND date=? AND done=1",
    ).get(user, date) as {
      n: number;
    }).n,
  );
  const mins = Number(
    (db.prepare(
      "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=? AND date=?",
    ).get(user, date) as {
      n: number;
    }).n,
  );
  const check = !!db.prepare(
    "SELECT 1 FROM checkins WHERE user_id=? AND date=?",
  ).get(user, date);
  return task > 0 || mins >= 25 || check;
}
function streak(user: UserId, today: string): number {
  let cursor = active(user, today) ? today : shift(today, -1), count = 0;
  while (active(user, cursor)) {
    count++;
    cursor = shift(cursor, -1);
  }
  return count;
}
function teamStreak(today: string): number {
  let cursor = ids.every((u) => active(u, today)) ? today : shift(today, -1),
    count = 0;
  while (ids.every((u) => active(u, cursor))) {
    count++;
    cursor = shift(cursor, -1);
  }
  return count;
}
export function levelForXp(xp: number): {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
  const start = 100 * (level - 1) ** 2, next = 100 * level ** 2;
  const title = level >= 15
    ? "Legends"
    : level >= 10
    ? "World-Class"
    : level >= 7
    ? "Unstoppable"
    : level >= 4
    ? "Momentum"
    : level >= 2
    ? "Ignite"
    : "Spark";
  return {
    level,
    title,
    xpIntoLevel: xp - start,
    xpForNextLevel: next - start,
  };
}
function dayStats(user: UserId, date: string) {
  const db = getDb();
  const tasks = db.prepare(
    "SELECT COUNT(*) n FROM tasks WHERE user_id=? AND date=? AND done=1",
  ).get(user, date) as {
    n: number;
  };
  const focus = db.prepare(
    "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=? AND date=?",
  ).get(user, date) as {
    n: number;
  };
  return { tasksDone: Number(tasks.n), focusMinutes: Number(focus.n) };
}
const quotes = [
  ["It always seems impossible until it's done.", "Nelson Mandela"],
  [
    "Great things are done by a series of small things brought together.",
    "Vincent van Gogh",
  ],
  ["Well done is better than well said.", "Benjamin Franklin"],
  ["The secret of getting ahead is getting started.", "Mark Twain"],
  [
    "It does not matter how slowly you go as long as you do not stop.",
    "Confucius",
  ],
  ["Alone we can do so little; together we can do so much.", "Helen Keller"],
  [
    "Coming together is a beginning; keeping together is progress; working together is success.",
    "Henry Ford",
  ],
  ["None of us is as smart as all of us.", "Ken Blanchard"],
  ["The way to get started is to quit talking and begin doing.", "Walt Disney"],
  [
    "Success is the sum of small efforts, repeated day in and day out.",
    "Robert Collier",
  ],
  [
    "It is not that I'm so smart, but I stay with the questions much longer.",
    "Albert Einstein",
  ],
  ["If you can dream it, you can do it.", "Walt Disney"],
  ["The only way to do great work is to love what you do.", "Steve Jobs"],
  [
    "Genius is one percent inspiration and ninety-nine percent perspiration.",
    "Thomas Edison",
  ],
  ["There are no shortcuts to any place worth going.", "Beverly Sills"],
  [
    "Great things are not done by impulse, but by a series of small things brought together.",
    "Vincent van Gogh",
  ],
  ["Quality is not an act, it is a habit.", "Aristotle"],
  ["The future depends on what you do today.", "Mahatma Gandhi"],
  [
    "If you want to lift yourself up, lift up someone else.",
    "Booker T. Washington",
  ],
  [
    "Coming together is a beginning; staying together is progress; working together is success.",
    "Henry Ford",
  ],
  ["Learning never exhausts the mind.", "Leonardo da Vinci"],
  [
    "The beautiful thing about learning is that nobody can take it away from you.",
    "B.B. King",
  ],
  ["An investment in knowledge pays the best interest.", "Benjamin Franklin"],
  [
    "The secret of change is to focus all of your energy not on fighting the old, but on building the new.",
    "Socrates",
  ],
  [
    "Perseverance is not a long race; it is many short races one after the other.",
    "Walter Elliot",
  ],
  ["It always seems impossible until it is done.", "Nelson Mandela"],
  ["The harder I work, the luckier I get.", "Samuel Goldwyn"],
  [
    "If everyone is moving forward together, then success takes care of itself.",
    "Henry Ford",
  ],
  ["The expert in anything was once a beginner.", "Helen Hayes"],
  [
    "Success is not final, failure is not fatal: it is the courage to continue that counts.",
    "Winston Churchill",
  ],
];
export function quoteForDate(date: string) {
  const n = Number(date.replaceAll("-", ""));
  return {
    text: quotes[n % quotes.length][0],
    author: quotes[n % quotes.length][1],
  };
}
function xpFor(user: UserId): number {
  const db = getDb();
  const tasks = Number(
    (db.prepare("SELECT COUNT(*) n FROM tasks WHERE user_id=? AND done=1").get(
      user,
    ) as {
      n: number;
    }).n,
  );
  const focus = Number(
    (db.prepare(
      "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=?",
    ).get(user) as {
      n: number;
    }).n,
  );
  const check = Number(
    (db.prepare("SELECT COUNT(*) n FROM checkins WHERE user_id=?").get(
      user,
    ) as {
      n: number;
    }).n,
  );
  const milestones = Number(
    (db.prepare(
      "SELECT COUNT(*) n FROM milestones m JOIN goals g ON g.id=m.goal_id WHERE g.user_id=? AND m.done=1",
    ).get(user) as {
      n: number;
    }).n,
  );
  return 10 * tasks + Math.floor(focus / 5) + 15 * check + 50 * milestones;
}
export function buildDashboard(requestedDate?: string): Dashboard {
  const db = getDb(), today = requestedDate ?? todayInTz();
  const weekStart = shift(today, -6), heatStart = shift(today, -83);
  const totalXp = ids.reduce((sum, id) => sum + xpFor(id), 0),
    level = levelForXp(totalXp);
  const heatmap = [] as Dashboard["team"]["heatmap"];
  for (let i = 0; i < 84; i++) {
    const date = shift(heatStart, i);
    const row = { date, samu: 0, sansu: 0 };
    for (const user of ids) {
      const { tasksDone, focusMinutes } = dayStats(user, date);
      const score = tasksDone * 10 + focusMinutes;
      row[user] = score <= 0
        ? 0
        : score < 25
        ? 1
        : score < 60
        ? 2
        : score < 120
        ? 3
        : 4;
    }
    heatmap.push(row);
  }
  const members = {} as Dashboard["members"];
  for (const user of ids) {
    const allTasks = db.prepare(
      "SELECT id,user_id,date,title,track_id,est_minutes,priority,done,done_at,created_at FROM tasks WHERE user_id=? AND date=?",
    ).all(user, today) as Record<string, unknown>[];
    const focusToday = Number(
      (db.prepare(
        "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=? AND date=?",
      ).get(user, today) as {
        n: number;
      }).n,
    );
    const checked = !!db.prepare(
      "SELECT 1 FROM checkins WHERE user_id=? AND date=?",
    ).get(user, today);
    const weekFocus = Number(
      (db.prepare(
        "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=? AND date BETWEEN ? AND ?",
      ).get(user, weekStart, today) as {
        n: number;
      }).n,
    );
    const weekDone = Number(
      (db.prepare(
        "SELECT COUNT(*) n FROM tasks WHERE user_id=? AND date BETWEEN ? AND ? AND done=1",
      ).get(user, weekStart, today) as {
        n: number;
      }).n,
    );
    const tracks = db.prepare(
      "SELECT id,name,emoji,color FROM tracks WHERE user_id=? ORDER BY sort,id",
    ).all(user) as {
      id: number;
      name: string;
      emoji: string;
      color: string;
    }[];
    const trackStats = tracks.map((t) => ({
      ...t,
      weekMinutes: Number(
        (db.prepare(
          "SELECT COALESCE(SUM(minutes),0) n FROM focus_sessions WHERE user_id=? AND track_id=? AND date BETWEEN ? AND ?",
        ).get(user, t.id, weekStart, today) as {
          n: number;
        }).n,
      ),
      weekTasksDone: Number(
        (db.prepare(
          "SELECT COUNT(*) n FROM tasks WHERE user_id=? AND track_id=? AND date BETWEEN ? AND ? AND done=1",
        ).get(user, t.id, weekStart, today) as {
          n: number;
        }).n,
      ),
    }));
    const goals = db.prepare(
      "SELECT id,title,status FROM goals WHERE user_id=? ORDER BY created_at",
    ).all(user) as {
      id: number;
      title: string;
      status: string;
    }[];
    members[user] = {
      ...({
        samu: { name: "Samarth", nickname: "Samu" },
        sansu: { name: "Sanskriti", nickname: "Sansu" },
      } as const)[user],
      id: user,
      today: {
        tasksDone: allTasks.filter((t) => Boolean(t.done)).length,
        tasksTotal: allTasks.length,
        focusMinutes: focusToday,
        checkedIn: checked,
      },
      streak: streak(user, today),
      weekFocusMinutes: weekFocus,
      weekTasksDone: weekDone,
      xp: xpFor(user),
      tracks: trackStats,
      goals: goals.map((g) => {
        const ms = db.prepare(
          "SELECT COUNT(*) total,SUM(done) done FROM milestones WHERE goal_id=?",
        ).get(g.id) as {
          total: number;
          done: number | null;
        };
        return {
          id: g.id,
          title: g.title,
          progress: g.status === "done"
            ? 100
            : ms.total
            ? Math.round(100 * (ms.done ?? 0) / ms.total)
            : 0,
        };
      }),
    };
  }
  const todayDone = ids.reduce((s, u) => s + members[u].today.tasksDone, 0),
    todayTotal = ids.reduce((s, u) => s + members[u].today.tasksTotal, 0);
  const weekFocusMinutes = ids.reduce(
      (s, u) => s + members[u].weekFocusMinutes,
      0,
    ),
    weekTasksDone = ids.reduce((s, u) => s + members[u].weekTasksDone, 0);
  const deadlines = db.prepare(
    "SELECT id,title,date,who,note,is_estimate FROM deadlines WHERE date>=? ORDER BY date LIMIT 5",
  ).all(today) as {
    id: number;
    title: string;
    date: string;
    who: UserId | "both";
    note: string;
    is_estimate: number;
  }[];
  return {
    date: today,
    team: {
      streak: teamStreak(today),
      bestStreak: bestTeamStreak(today),
      xp: totalXp,
      level: level.level,
      levelTitle: level.title,
      xpIntoLevel: level.xpIntoLevel,
      xpForNextLevel: level.xpForNextLevel,
      weekFocusMinutes,
      weekTasksDone,
      todayTasksDone: todayDone,
      todayTasksTotal: todayTotal,
      heatmap,
    },
    members,
    deadlines: deadlines.map((d) => ({
      id: Number(d.id),
      title: d.title,
      date: d.date,
      who: d.who,
      note: d.note,
      isEstimate: !!d.is_estimate,
      daysLeft: Math.round(
        (Date.parse(`${d.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
          86400000,
      ),
    })),
    quote: quoteForDate(today),
  };
}
function bestTeamStreak(today: string): number {
  const db = getDb();
  const earliest = (user: UserId) =>
    db.prepare(`SELECT MIN(day) day FROM (
   SELECT date AS day FROM tasks WHERE user_id=? AND done=1
   UNION ALL SELECT date AS day FROM focus_sessions WHERE user_id=?
   UNION ALL SELECT date AS day FROM checkins WHERE user_id=?
 )`).get(user, user, user) as {
      day: string | null;
    };
  const first = ids.map(earliest).map((x) => x.day).filter((x): x is string =>
    x !== null
  ).sort().at(-1);
  if (!first || first > today) {
    return 0;
  }
  let best = 0, run = 0;
  for (let d = first; d <= today; d = shift(d, 1)) {
    if (ids.every((u) => active(u, d))) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}
