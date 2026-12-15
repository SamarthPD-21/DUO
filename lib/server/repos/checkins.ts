import { getDb, one, run, tx } from "../db";
import type { U, Checkin } from "../../types";
const DEFAULTS: Checkin = { energy: 3, mood: 3, hours: 0, wins: "", blockers: "", tomorrow: "" };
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
/** Changes only the given fields, so edits made elsewhere to the other fields survive. */
export function patchCheckin(user: U, date: string, patch: Partial<Checkin>): Checkin {
  const db = getDb();
  return tx(db, () => saveCheckin(user, date, { ...(getCheckin(user, date) ?? DEFAULTS), ...patch }));
}
