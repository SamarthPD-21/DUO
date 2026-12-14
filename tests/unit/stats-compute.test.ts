import test from "node:test";
import assert from "node:assert/strict";
import { computeDashboard } from "@/lib/server/stats/compute";
import type { DashboardData } from "@/lib/server/stats/load";

test("dashboard computation derives streaks, XP, and heatmap from aggregated rows", () => {
  const activity: DashboardData["activity"] = [];
  for (const date of ["2026-11-12", "2026-11-13"]) {
    activity.push({
      user_id: "samu",
      date,
      tasks_done: 1,
      tasks_total: 2,
      dsa_solved: 0,
      focus_minutes: 25,
      checked_in: 0,
      goals_done: 0,
      goals_total: 0,
    });
    activity.push({
      user_id: "sansu",
      date,
      tasks_done: 0,
      tasks_total: 1,
      dsa_solved: 0,
      focus_minutes: 0,
      checked_in: 1,
      goals_done: 0,
      goals_total: 0,
    });
  }
  const data: DashboardData = {
    activity,
    xp: [
      { user_id: "samu", xp: 15 },
      { user_id: "sansu", xp: 15 },
    ],
    tracks: [],
    goals: [],
    deadlines: [],
    missions: [],
    dsaTargets: [],
  };
  const dashboard = computeDashboard(
    data,
    "2026-11-13",
    "2026-11-07",
    "2026-08-22",
    { text: "Keep going", author: "DUO" },
  );
  assert.equal(dashboard.team.streak, 2);
  assert.equal(dashboard.team.bestStreak, 2);
  assert.equal(dashboard.team.xp, 30);
  assert.equal(dashboard.team.heatmap.at(-1)?.samu, 2);
  assert.equal(dashboard.members.sansu.today.checkedIn, true);
});
