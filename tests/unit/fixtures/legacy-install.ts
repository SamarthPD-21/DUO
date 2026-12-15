import { createHash, scryptSync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { schema } from "./v6";
import { cli, a, b } from "../harness";

function record(value: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(value, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 67108864 });
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}
export const auth = JSON.stringify({ samu: record(a), sansu: record(b) });

/** Creates a version 6 install in a folder: the old database (in WAL mode), its auth file and sample rows. */
export function legacy(folder: string) {
  const db = new DatabaseSync(join(folder, "duo.db"));
  db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;" + schema + "PRAGMA user_version=6");
  writeFileSync(join(folder, "auth.json"), auth);
  db.exec(
    "INSERT INTO tracks(id,user_id,name,emoji,color,sort) VALUES(40,'samu','Legacy','🌍', '#206149',3)",
  );
  db.exec(
    "INSERT INTO tracks(id,user_id,name,emoji,color,sort) VALUES(41,'sansu','Legacy','🌍', '#206149',3)",
  );
  db.exec(
    `INSERT INTO tasks(id,user_id,date,title,track_id,est_minutes,priority,done,done_at,created_at)
      VALUES(5,'samu','2026-12-15','Parser issue',40,25,2,0,NULL,1)`,
  );
  db.exec(
    `INSERT INTO day_goals(id,user_id,date,title,track_id,done,done_at,sort,created_at) VALUES(5,'sansu',
      '2026-12-15','Guide',41,0,NULL,0,1)`,
  );
  db.exec("INSERT INTO dsa_settings(user_id,daily_target) VALUES('samu',4)");
  db.exec("INSERT INTO app_meta(key,value) VALUES('seeded','1')");
  db.exec(
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES('expired','sansu',1,2)",
  );
  db.exec("INSERT INTO lockouts(ip,failed,locked_until) VALUES('203.0.113.9',3,4102444800000)");
  db.exec(
    `INSERT INTO focus_sessions(id,user_id,track_id,task_id,date,minutes,note,created_at) VALUES(1,'sansu',
      41,NULL,'2026-12-15',15,'Unicode \u4e2d',1)`,
  );
  db.exec(
    `INSERT INTO checkins(user_id,date,energy,mood,hours,wins,blockers,tomorrow) VALUES('samu','2026-12-15',
      5,4,2.5,'\u2714','none','\u4f60\u597d')`,
  );
  db.exec(
    `INSERT INTO goals(id,user_id,track_id,title,description,target_date,status,created_at) VALUES(1,'samu',
      40,'Goal','Desc','2026-12-20','active',1)`,
  );
  db.exec("INSERT INTO milestones(id,goal_id,title,done,sort) VALUES(1,1,'Step',0,1)");
  db.exec(
    "INSERT INTO deadlines(id,title,date,who,note,is_estimate) VALUES(1,'D','2026-12-16','both','soon',1)",
  );
  db.exec(
    "INSERT INTO cheers(id,from_user,to_user,message,created_at,seen) VALUES(1,'samu','sansu','Hi',1,0)",
  );
  db.exec("INSERT INTO day_plans(user_id,date,mission) VALUES('samu','2026-12-15','Mission')");
  db.exec(
    `INSERT INTO day_goals(id,user_id,date,title,track_id,done,done_at,sort,created_at) VALUES(6,'samu',
      '2026-12-16','Second',40,0,NULL,1,1),(7,'sansu','2026-12-17','Third',41,0,NULL,2,1),(8,'samu',
      '2026-12-18','Fourth',40,0,NULL,3,1)`,
  );
  db.exec(
    `INSERT INTO classes(id,title,weekday,start_time,end_time,location,who,note,created_by,created_at)
      VALUES(1,'Class',1,'09:00','10:00','Room','both','N','samu',1)`,
  );
  db.exec(
    `INSERT INTO notes(id,title,body,pinned,version,created_by,updated_by,created_at,updated_at) VALUES(1,
      'N','\u4e16\u754c \uD83C\uDF0D',1,2,'samu','sansu',1,2)`,
  );
  db.exec(
    `INSERT INTO judge_handles(user_id,platform,handle,updated_at) VALUES('samu','leetcode','sam',1),
      ('sansu','codechef','chef',1)`,
  );
  db.exec("INSERT INTO judge_attempts(user_id,platform,last_attempt_at) VALUES('samu','leetcode',1)");
  db.exec(
    `INSERT INTO judge_stats(user_id,platform,fetched_at,ok,error,solved,easy,medium,hard,rating,max_rating,
      rank_label,contests) VALUES('sansu','codechef',1,0,'failed',12,NULL,NULL,NULL,1500,1600,'4*',3)`,
  );
  db.exec(
    `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
      VALUES('sansu','codechef','cc1','CC','https://codechef.com/problems/CC','medium',1,'2026-12-15')`,
  );
  db.exec(
    `INSERT INTO contests(id,platform,name,url,starts_at,duration_s,fetched_at) VALUES('cc:START',
      'codechef','Start','https://codechef.com/START',4102444800000,7200,1)`,
  );
  db.exec(
    "INSERT INTO contest_plans(user_id,contest_id) VALUES('samu','cc:START'),('sansu','cc:START')",
  );
  db.exec(
    `INSERT INTO time_blocks(id,user_id,date,start_time,end_time,title,track_id,kind,done,created_at)
      VALUES(1,'samu','2026-12-15','23:30','23:59','Night',40,'other',0,1)`,
  );
  db.exec(
    `INSERT INTO judge_solves(user_id,platform,problem_key,title,url,difficulty,solved_at,date)
      VALUES('samu','leetcode','two-sum','Two Sum','https://leetcode.com/problems/two-sum/',NULL,
      1765760000000,'2026-12-15')`,
  );
  db.exec(
    `INSERT INTO problem_log(id,user_id,title,url,platform,difficulty,topics,notes,solved_on,revisit_stage,
      revisit_on,created_at) VALUES(1,'sansu','Manual','','other','unknown','','manual note','2026-12-15',0,
      '2026-12-18',1)`,
  );
  db.prepare("INSERT INTO sessions VALUES(?,'sansu',1,4102444800000)").run(
    createHash("sha256").update("live").digest("hex"),
  );
  db.exec(`INSERT INTO day_goals VALUES
 (9,'sansu','2026-12-15','🌱',41,1,23,1,1),
 (10,'sansu','2026-12-15','🌳',41,0,NULL,2,1),
 (11,'sansu','2026-12-15','🌸',41,0,NULL,3,1)`);
  return db;
}
export const run = (folder: string, input = "", extra: Record<string, string> = {}) =>
  cli("import-v6", input, [], folder, extra);
