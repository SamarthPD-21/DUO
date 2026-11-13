import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "duo-repos-"));
process.env.DUO_DATA_DIR = directory;
const { getDb } = await import("@/lib/server/db");
const { deleteTask, getTask, updateTask } = await import("@/lib/server/repos/tasks");
const { deleteTrack, getTrack, updateTrack } = await import(
  "@/lib/server/repos/tracks"
);
const { deleteGoal, getGoal, updateGoal } = await import("@/lib/server/repos/goals");
const { deleteMilestone, getMilestone, updateMilestone } = await import(
  "@/lib/server/repos/milestones"
);
const { listFocusSessions } = await import("@/lib/server/repos/focus");
const { getCheckin, saveCheckin } = await import("@/lib/server/repos/checkins");
const { listCheers, markCheerSeen } = await import("@/lib/server/repos/cheers");

test("resource repositories scope reads and writes to the requested user", () => {
  const db = getDb();
  const track = Number(
    db.prepare(
      `INSERT INTO tracks(user_id,name,emoji,color)
       VALUES('samu','Private','x','#123456')`,
    ).run().lastInsertRowid,
  );
  const task = Number(
    db.prepare(
      `INSERT INTO tasks(user_id,date,title,track_id,created_at)
       VALUES('samu','2026-11-13','Private task',?,1)`,
    ).run(track).lastInsertRowid,
  );
  const goal = Number(
    db.prepare(
      "INSERT INTO goals(user_id,title,created_at) VALUES('samu','Private goal',1)",
    ).run().lastInsertRowid,
  );
  const milestone = Number(
    db.prepare(
      "INSERT INTO milestones(goal_id,title) VALUES(?,'Private milestone')",
    ).run(goal).lastInsertRowid,
  );
  db.prepare("INSERT INTO focus_sessions(user_id,date,minutes,created_at) VALUES('samu','2026-11-13',25,1)").run();
  db.prepare("INSERT INTO checkins(user_id,date,energy,mood,hours) VALUES('samu','2026-11-13',3,3,1)").run();
  const cheer = Number(
    db.prepare(
      `INSERT INTO cheers(from_user,to_user,message,created_at)
       VALUES('samu','sansu','Private cheer',1)`,
    ).run().lastInsertRowid,
  );

  assert.equal(getTrack("sansu", track), null);
  assert.equal(getTask("sansu", task), null);
  assert.equal(getGoal("sansu", goal), null);
  assert.equal(getMilestone("sansu", milestone), null);
  assert.equal(updateTask("sansu", task, { title: "Changed" }), null);
  assert.equal(updateTrack("sansu", track, { name: "Changed" }), null);
  assert.equal(updateGoal("sansu", goal, { title: "Changed" }), null);
  assert.equal(updateMilestone("sansu", milestone, { title: "Changed" }), null);
  assert.equal(deleteTask("sansu", task), false);
  assert.equal(deleteTrack("sansu", track), false);
  assert.equal(deleteGoal("sansu", goal), false);
  assert.equal(deleteMilestone("sansu", milestone), false);
  assert.equal(listFocusSessions("sansu", "2026-11-13").length, 0);
  assert.equal(getCheckin("sansu", "2026-11-13"), null);
  saveCheckin("sansu", "2026-11-13", {
    energy: 5,
    mood: 5,
    hours: 8,
    wins: "",
    blockers: "",
    tomorrow: "",
  });
  assert.equal(getCheckin("samu", "2026-11-13")?.energy, 3);
  assert.equal(listCheers("samu").some((item) => item.id === cheer), false);
  assert.equal(markCheerSeen("samu", cheer), false);
  assert.equal(markCheerSeen("sansu", cheer), true);
});

test.after(() => rmSync(directory, { recursive: true, force: true }));
