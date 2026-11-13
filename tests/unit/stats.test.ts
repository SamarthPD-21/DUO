import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "duo-stats-"));
process.env.DUO_DATA_DIR = dir;
const { getDb } = await import("../../lib/server/db");
const { levelForXp, todayInTz, buildDashboard } = await import(
  "../../lib/server/stats"
);
test("level thresholds and progress math are exact", () => {
  assert.deepEqual(levelForXp(0), {
    level: 1,
    title: "Spark",
    xpIntoLevel: 0,
    xpForNextLevel: 100,
  });
  assert.deepEqual(levelForXp(100), {
    level: 2,
    title: "Ignite",
    xpIntoLevel: 0,
    xpForNextLevel: 300,
  });
  assert.deepEqual(levelForXp(400), {
    level: 3,
    title: "Ignite",
    xpIntoLevel: 0,
    xpForNextLevel: 500,
  });
  assert.equal(levelForXp(900).title, "Momentum");
  assert.equal(levelForXp(19600).title, "Legends");
});
test("timezone date and fresh dashboard heatmap contract", () => {
  assert.equal(
    todayInTz(new Date("2026-01-01T20:00:00.000Z"), "Asia/Kolkata"),
    "2026-01-02",
  );
  const dash = buildDashboard("2026-11-12");
  assert.equal(dash.team.heatmap.length, 84);
  assert.equal(dash.team.heatmap.at(-1)?.date, "2026-11-12");
  assert.equal(dash.team.streak, 0);
});
test("personal and team streaks handle today and yesterday edges", () => {
  const db = getDb();
  db.prepare(
    `INSERT INTO tasks(user_id,date,title,created_at,done,done_at)
     VALUES('samu','2026-11-12','a',1,1,2)`,
  ).run();
  db.prepare(
    "INSERT INTO checkins(user_id,date,energy,mood,hours) VALUES('sansu','2026-11-12',3,3,1)",
  ).run();
  const today = buildDashboard("2026-11-12");
  assert.equal(today.team.streak, 1);
  assert.equal(today.members.samu.streak, 1);
  assert.equal(today.members.sansu.streak, 1);
  const yesterday = buildDashboard("2026-11-13");
  assert.equal(yesterday.members.samu.streak, 1);
  assert.equal(yesterday.team.streak, 1);
});
test.after(() => {
  rmSync(dir, { recursive: true, force: true });
});
