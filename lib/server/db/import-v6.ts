import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  copyFileSync,
  linkSync,
  unlinkSync,
  openSync,
  closeSync,
  fsyncSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { backup, DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { SCHEMA_SQL } from "./schema";
import { verifySchema } from "./open";
import { hashPassword } from "../password-file.mjs";
import type { U } from "../../types";

export type ImportOptions = {
  dataDir?: string;
  timeZone?: string;
  passwords?: Partial<Record<U, string>>;
  now?: number;
  prompt?: (user: U) => Promise<string>;
};
const tables = [
  "sessions",
  "lockouts",
  "tracks",
  "tasks",
  "focus_sessions",
  "checkins",
  "goals",
  "milestones",
  "deadlines",
  "cheers",
  "day_plans",
  "day_goals",
  "classes",
  "notes",
  "app_meta",
  "judge_handles",
  "judge_attempts",
  "judge_stats",
  "judge_solves",
  "dsa_settings",
  "problem_log",
  "contests",
  "contest_plans",
  "time_blocks",
] as const;
const columns: Record<(typeof tables)[number], string> = {
  sessions: "token_hash,user_id,created_at,expires_at",
  lockouts: "ip,failed,locked_until",
  tracks: "id,user_id,name,emoji,color,sort",
  tasks: "id,user_id,date,title,track_id,est_minutes,priority,done,done_at,created_at",
  focus_sessions: "id,user_id,track_id,task_id,date,minutes,note,created_at",
  checkins: "user_id,date,energy,mood,hours,wins,blockers,tomorrow",
  goals: "id,user_id,track_id,title,description,target_date,status,created_at",
  milestones: "id,goal_id,title,done,sort",
  deadlines: "id,title,date,who,note,is_estimate",
  cheers: "id,from_user,to_user,message,created_at,seen",
  day_plans: "user_id,date,mission",
  day_goals: "id,user_id,date,title,track_id,done,done_at,sort,created_at",
  classes: "id,title,weekday,start_time,end_time,location,who,note,created_by,created_at",
  notes: "id,title,body,pinned,version,created_by,updated_by,created_at,updated_at",
  app_meta: "key,value",
  judge_handles: "user_id,platform,handle,updated_at",
  judge_attempts: "user_id,platform,last_attempt_at",
  judge_stats:
    "user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,rank_label,contests",
  judge_solves: "user_id,platform,problem_key,title,url,difficulty,solved_at,date",
  dsa_settings: "user_id,daily_target",
  problem_log:
    "id,user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,revisit_on,created_at",
  contests: "id,platform,name,url,starts_at,duration_s,fetched_at",
  contest_plans: "user_id,contest_id",
  time_blocks: "id,user_id,date,start_time,end_time,title,track_id,kind,done,created_at",
};

type Table = (typeof tables)[number];
type Row = Record<string, SQLOutputValue>;
const users = ["samu", "sansu"] as const;
const names: Partial<Record<Table, string>> = {
  day_goals: "tasks",
  focus_sessions: "focus",
  day_plans: "intentions",
  time_blocks: "blocks",
  app_meta: "meta",
};

function inspect(db: DatabaseSync, auth: Buffer | null, tz: string) {
  const check = db.prepare("PRAGMA integrity_check").all();
  if (
    check.length !== 1 ||
    check[0].integrity_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get()
  )
    throw new Error("Invalid snapshot integrity or foreign keys");
  // Version 6 only added two indexes, so a database still at version 5 has identical tables and data.
  const version = db.prepare("PRAGMA user_version").get()?.user_version;
  if (version !== 5 && version !== 6) throw new Error("Expected schema version 5 or 6");
  const count = db
    .prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .get();
  if (count?.n !== tables.length) throw new Error("Unexpected v6 tables");
  const hash = createHash("sha256");
  function add(values: unknown[]) {
    const bytes = Buffer.from(JSON.stringify(values));
    const size = Buffer.alloc(4);
    size.writeUInt32BE(bytes.length);
    hash.update(size).update(bytes);
  }
  add([6, ...tables]);
  const data = new Map<Table, { order: string; rows: Row[] }>();
  const counts: Record<string, number> = {};
  const perUser: Record<string, Record<U, number>> = {};
  for (const table of tables) {
    const info = db.prepare(`PRAGMA table_info(${table})`).all();
    const fields = columns[table].split(",");
    if (fields.length !== info.length || fields.some((c) => !info.some((r) => r.name === c)))
      throw new Error("Unexpected columns in " + table);
    const order =
      table === "judge_solves"
        ? "user_id,platform,problem_key"
        : info
            .filter((r) => r.pk)
            .sort((a, b) => Number(a.pk) - Number(b.pk))
            .map((r) => r.name)
            .join(",");
    if (!order) throw new Error("Missing primary key in " + table);
    const types = fields.map((c) => `typeof(${c}) AS type_${c}`).join(",");
    const rows = db.prepare(`SELECT ${columns[table]},${types} FROM ${table} ORDER BY ${order}`).all();
    data.set(table, { order, rows });
    counts[table] = rows.length;
    const totals = { samu: 0, sansu: 0 };
    perUser[table] = totals;
    add([table, rows.length]);
    for (const row of rows) {
      const owner =
        row.user_id ??
        row.created_by ??
        row.from_user ??
        row.who ??
        (table === "milestones"
          ? db.prepare("SELECT user_id FROM goals WHERE id=?").get(row.goal_id)?.user_id
          : null);
      for (const u of users) if (owner === u || owner === "both") totals[u]++;
      add(fields.map((c) => [row["type_" + c], row[c]]));
      for (const field of fields) delete row["type_" + field];
    }
  }
  add([auth === null ? "missing" : "bytes", auth?.toString("base64"), tz]);
  return { data, counts, perUser, fingerprint: hash.digest("hex") };
}
type Snapshot = ReturnType<typeof inspect>;

async function resolveCredentials(bytes: Buffer | null, options: ImportOptions) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes?.toString() ?? "{}");
  } catch {
    parsed = {};
  }
  const records = parsed as Partial<Record<U, { salt: string; hash: string }>> | null;
  const result = new Map<U, { salt: Buffer; hash: Buffer }>();
  for (const user of users) {
    let record = records?.[user];
    let value = options.passwords?.[user] ?? process.env["DUO_" + user.toUpperCase() + "_PASSWORD"];
    if (
      value === undefined &&
      (!record ||
        typeof record.salt !== "string" ||
        typeof record.hash !== "string" ||
        !/^[a-f0-9]{32}$/i.test(record.salt) ||
        !/^[a-f0-9]{128}$/i.test(record.hash))
    ) {
      if (!options.prompt) throw new Error("Missing credentials for " + user);
      value = await options.prompt(user);
    }
    if (value !== undefined) {
      if (value.length < 10 || value.length > 1024) throw new Error("Invalid password length");
      record = await hashPassword(value);
    }
    if (!record) throw new Error("Missing credentials");
    result.set(user, { salt: Buffer.from(record.salt, "hex"), hash: Buffer.from(record.hash, "hex") });
  }
  return result;
}

function populate(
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

function verifyProjection(db: DatabaseSync, snapshot: Snapshot) {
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

function verifyFile(path: string, tz: string, snapshot: Snapshot, project: boolean) {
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

export async function importV6(options: ImportOptions = {}) {
  const dir = options.dataDir ?? process.env.DUO_DATA_DIR ?? join(process.cwd(), "data");
  const tz = options.timeZone ?? process.env.DUO_TZ ?? "Asia/Kolkata";
  const lock = join(dir, ".import-v6.lock");
  const output = join(dir, "planner.db");
  const nonce = randomUUID();
  const temp = join(dir, ".planner.db.import-" + nonce);
  const fd = openSync(lock, "wx", 0o600);
  try {
    const backups = join(dir, "backups");
    mkdirSync(backups, { recursive: true, mode: 0o700 });
    chmodSync(backups, 0o700);
    const stamp = new Date(options.now ?? Date.now()).toISOString().replaceAll(":", "-");
    const folder = join(backups, "v6-" + stamp + "-" + nonce);
    mkdirSync(folder, { mode: 0o700 });
    const file = join(folder, "duo.db");
    const live = new DatabaseSync(join(dir, "duo.db"), { readOnly: true });
    try {
      await backup(live, file);
    } finally {
      live.close();
    }
    chmodSync(file, 0o600);
    const auth = join(folder, "auth.json");
    const original = join(dir, "auth.json");
    if (existsSync(original)) {
      copyFileSync(original, auth);
      chmodSync(auth, 0o600);
    }
    const bytes = existsSync(auth) ? readFileSync(auth) : null;
    const copy = new DatabaseSync(file, { readOnly: true });
    let snapshot: Snapshot;
    try {
      snapshot = inspect(copy, bytes, tz);
    } finally {
      copy.close();
    }
    const { counts, perUser, fingerprint } = snapshot;
    const report = { counts, perUser, fingerprint, backup: file };
    if (existsSync(output)) {
      verifyFile(output, tz, snapshot, false);
      return report;
    }
    const records = await resolveCredentials(bytes, options);
    const db = new DatabaseSync(temp);
    try {
      chmodSync(temp, 0o600);
      db.exec("PRAGMA journal_mode=DELETE;PRAGMA foreign_keys=ON;BEGIN IMMEDIATE");
      populate(db, snapshot, records, tz);
      verifySchema(db, tz);
      verifyProjection(db, snapshot);
      db.exec("COMMIT");
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    } finally {
      db.close();
    }
    verifyFile(temp, tz, snapshot, true);
    try {
      linkSync(temp, output);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      verifyFile(output, tz, snapshot, false);
    }
    unlinkSync(temp);
    const directory = openSync(dir, "r");
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
    return report;
  } finally {
    try {
      for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(temp + suffix, { force: true });
    } finally {
      closeSync(fd);
      unlinkSync(lock);
    }
  }
}
