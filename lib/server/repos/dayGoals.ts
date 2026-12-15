import { getDb, one } from "../db";
import type { U } from "../../types";
export function setIntention(user: U, date: string, mission: string): void {
  getDb()
    .prepare(
      `INSERT INTO intentions(user_id,date,mission) VALUES(?,?,?)
 ON CONFLICT(user_id,date) DO UPDATE SET mission=excluded.mission`,
    )
    .run(user, date, mission);
}
export function getIntention(user: U, date: string): string {
  const r = one<{ mission: string }>(
    getDb(),
    "SELECT mission FROM intentions WHERE user_id=? AND date=?",
    user,
    date,
  );
  return r?.mission ?? "";
}
