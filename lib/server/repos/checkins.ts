import { getDb, one, run } from "../db";
import type { CheckinRow } from "../db/rows";
import type { UserId } from "../../types";
import { toCheckin } from "./mappers";

export function getCheckin(user: UserId, date: string) {
  const row = one<CheckinRow>(
    getDb(),
    "SELECT * FROM checkins WHERE user_id=? AND date=?",
    user,
    date,
  );
  return row ? toCheckin(row) : null;
}

export function saveCheckin(
  user: UserId,
  date: string,
  values: Omit<CheckinRow, "user_id" | "date">,
) {
  run(
    getDb(),
    `INSERT INTO checkins(
       user_id,date,energy,mood,hours,wins,blockers,tomorrow
     ) VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(user_id,date) DO UPDATE SET
       energy=excluded.energy,
       mood=excluded.mood,
       hours=excluded.hours,
       wins=excluded.wins,
       blockers=excluded.blockers,
       tomorrow=excluded.tomorrow`,
    user,
    date,
    values.energy,
    values.mood,
    values.hours,
    values.wins,
    values.blockers,
    values.tomorrow,
  );
  return getCheckin(user, date);
}
