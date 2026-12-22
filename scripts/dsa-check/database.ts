import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "../../server/config.mjs";
import { record } from "../../server/practice/judges/types";
import type { UserId } from "../../shared/types";
import { USERS } from "./args";
import type { Handles } from "./types";

/** Each person's judge handles, and the CodeChef solves the app's last sync estimated for the date. */
export function readDatabase(date: string): { handles: Handles; codechef: Record<UserId, number> } {
  if (!existsSync(DB_PATH)) throw new Error(`Database does not exist: ${DB_PATH}`);
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const handles: Handles = { samu: {}, sansu: {} };
    const rows = db
      .prepare("SELECT user_id,platform,handle FROM judge_handles ORDER BY user_id,platform")
      .all();
    for (const raw of rows) {
      const row = record(raw);
      if (
        (row?.user_id === "samu" || row?.user_id === "sansu") &&
        (row.platform === "leetcode" || row.platform === "codeforces" || row.platform === "codechef") &&
        typeof row.handle === "string"
      ) {
        handles[row.user_id][row.platform] = row.handle;
      }
    }

    const solveCount = db.prepare(
      `SELECT COUNT(*) AS count FROM judge_solves WHERE user_id=? AND platform='codechef' AND problem_key
        GLOB 'delta:*' AND date=?`,
    );
    const codechef: Record<UserId, number> = { samu: 0, sansu: 0 };
    for (const user of USERS) {
      const row = record(solveCount.get(user, date));
      const count = row?.count;
      codechef[user] = typeof count === "number" ? count : 0;
    }
    return { handles, codechef };
  } finally {
    db.close();
  }
}
