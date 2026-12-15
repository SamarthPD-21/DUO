import type { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "./schema";
import type { resolveCredentials } from "./v6-credentials";
import type { Snapshot } from "./v6-snapshot";
import { columns, names, tables } from "./v6-tables";

/** Writes the snapshot into a fresh planner schema, mapping old tables onto new ones. */
export function populate(
  db: DatabaseSync,
  snapshot: Snapshot,
  records: Awaited<ReturnType<typeof resolveCredentials>>,
  tz: string,
) {
  db.exec(SCHEMA_SQL);
  const settings = snapshot.data.get("dsa_settings")!.rows;
  for (const [id, record] of records) {
    const target = settings.find((r) => r.user_id === id)?.daily_target ?? 3;
    db.prepare("INSERT INTO people(id,salt,hash,revision,target) VALUES(?,?,?,1,?)").run(
      id,
      record.salt,
      record.hash,
      target,
    );
  }
  for (const table of tables) {
    if (table === "dsa_settings") continue;
    const destination = names[table] ?? table;
    let fields = columns[table];
    if (table === "day_goals") fields = fields.replace(/^id,/, "legacy_goal_id,") + ",priority,pinned";
    if (table === "judge_stats") fields += ",last_good_at,high_water";
    const placeholders = fields
      .split(",")
      .map(() => "?")
      .join(",");
    const insert = db.prepare(`INSERT INTO ${destination}(${fields}) VALUES(${placeholders})`);
    for (const row of snapshot.data.get(table)!.rows) {
      const values = columns[table].split(",").map((c) => row[c]);
      if (table === "app_meta") values[0] = "v6:" + row.key;
      if (table === "day_goals") values.push(1, 1);
      if (table === "judge_stats")
        values.push(
          row.ok ? row.fetched_at : null,
          row.platform === "codechef" && (row.ok || Number(row.solved) > 0) ? row.solved : null,
        );
      insert.run(...values);
    }
  }
  db.exec("INSERT INTO feeds(platform,attempted_at) SELECT platform,0 FROM judges");
  db.prepare("INSERT INTO meta VALUES('timezone',?),('import:v6',?)").run(tz, snapshot.fingerprint);
}
