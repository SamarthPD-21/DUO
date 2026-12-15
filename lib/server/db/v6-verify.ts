import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { verifySchema } from "./open";
import type { Snapshot } from "./v6-snapshot";
import { columns, names, users } from "./v6-tables";

/** Checks that reading the planner back through the old columns gives exactly the snapshot rows. */
export function verifyProjection(db: DatabaseSync, snapshot: Snapshot) {
  const { data, counts } = snapshot;
  if (
    db.prepare("SELECT count(*) n FROM people").get()?.n !== 2 ||
    db.prepare("SELECT count(*) n FROM tasks").get()?.n !== counts.tasks + counts.day_goals
  )
    throw new Error("Unexpected people or task count");
  for (const [table, { rows, order }] of data) {
    if (table === "dsa_settings") {
      const actual = db.prepare("SELECT id,target FROM people").all();
      for (const id of users) {
        const expected = rows.find((r) => r.user_id === id)?.daily_target ?? 3;
        if (actual.find((r) => r.id === id)?.target !== expected) throw new Error("Settings mismatch");
      }
      continue;
    }
    let fields = columns[table];
    let filter = "";
    if (table === "tasks") filter = "WHERE legacy_goal_id IS NULL AND pinned=0 AND sort=0";
    if (table === "day_goals") {
      fields = fields.replace(/^id,/, "legacy_goal_id AS id,");
      filter = "WHERE legacy_goal_id IS NOT NULL AND pinned=1 AND est_minutes=25 AND priority=1";
    }
    if (table === "focus_sessions") filter = "WHERE request_id IS NULL";
    if (table === "app_meta") {
      fields = "substr(key,4) AS key,value";
      filter = "WHERE key GLOB 'v6:*'";
    }
    const projected = db
      .prepare(`SELECT ${fields} FROM ${names[table] ?? table} ${filter} ORDER BY ${order}`)
      .all();
    if (!isDeepStrictEqual(projected, rows)) throw new Error("Projection mismatch in " + table);
  }
  const max = db.prepare("SELECT coalesce(max(id),0) n FROM tasks WHERE legacy_goal_id IS NULL").get();
  const goals = db
    .prepare("SELECT id FROM tasks WHERE legacy_goal_id IS NOT NULL ORDER BY legacy_goal_id")
    .all();
  if (goals.some((row, i) => row.id !== Number(max?.n) + i + 1))
    throw new Error("Task allocation mismatch");
  if (
    db
      .prepare(
        `SELECT 1 FROM judge_stats WHERE last_good_at IS NOT (CASE WHEN ok THEN fetched_at END)
 OR high_water IS NOT (CASE WHEN platform='codechef' AND (ok OR solved>0) THEN solved END)`,
      )
      .get()
  )
    throw new Error("Judge baseline mismatch");
}

export function verifyFile(path: string, tz: string, snapshot: Snapshot, project: boolean) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    verifySchema(db, tz);
    if (db.prepare("SELECT value FROM meta WHERE key='import:v6'").get()?.value !== snapshot.fingerprint)
      throw new Error("Existing planner does not match snapshot");
    if (project) verifyProjection(db, snapshot);
  } finally {
    db.close();
  }
}
