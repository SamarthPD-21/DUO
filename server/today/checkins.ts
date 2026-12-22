import { one, run, tx } from "@/server/db";
import type { Checkin, UserId } from "@/shared/types";

const DEFAULTS: Checkin = { energy: 3, mood: 3, hours: 0, wins: "", blockers: "", tomorrow: "" };

export function getCheckin(user: UserId, date: string): Checkin | null {
  return (
    one<Checkin>(
      "SELECT energy,mood,hours,wins,blockers,tomorrow FROM checkins WHERE user_id=? AND date=?",
      user,
      date,
    ) ?? null
  );
}

export function saveCheckin(user: UserId, date: string, checkin: Checkin): Checkin {
  const { energy, mood, hours, wins, blockers, tomorrow } = checkin;
  run(
    `INSERT OR REPLACE INTO checkins(user_id,date,energy,mood,hours,wins,blockers,tomorrow)
     VALUES(?,?,?,?,?,?,?,?)`,
    user,
    date,
    energy,
    mood,
    hours,
    wins,
    blockers,
    tomorrow,
  );
  return checkin;
}

/** Changes only the given fields, so edits made elsewhere to the others survive. */
export function patchCheckin(user: UserId, date: string, patch: Partial<Checkin>): Checkin {
  return tx(() => saveCheckin(user, date, { ...(getCheckin(user, date) ?? DEFAULTS), ...patch }));
}
