import { getDb, one, run } from "../db";
import type { U, Checkin } from "../../types";
export function getCheckin(user: U, date: string): Checkin | null {
  const r = one<Checkin>(
    getDb(),
    "SELECT energy,mood,hours,wins,blockers,tomorrow FROM checkins WHERE user_id=? AND date=?",
    user,
    date,
  );
  return r ?? null;
}
export function saveCheckin(user: U, date: string, input: Checkin): Checkin {
  run(
    getDb(),
    `INSERT INTO checkins(user_id,date,energy,mood,hours,wins,blockers,tomorrow) VALUES(?,?,?,?,?,?,?,?)
 ON CONFLICT(user_id,date) DO UPDATE SET energy=excluded.energy,mood=excluded.mood,hours=excluded.hours,
   wins=excluded.wins,blockers=excluded.blockers,tomorrow=excluded.tomorrow`,
    user,
    date,
    input.energy,
    input.mood,
    input.hours,
    input.wins,
    input.blockers,
    input.tomorrow,
  );
  return input;
}
