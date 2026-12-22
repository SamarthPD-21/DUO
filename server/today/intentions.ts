import { one, run } from "@/server/db";
import type { UserId } from "@/shared/types";

export function getIntention(user: UserId, date: string): string {
  return (
    one<{ mission: string }>("SELECT mission FROM intentions WHERE user_id=? AND date=?", user, date)
      ?.mission ?? ""
  );
}

export function setIntention(user: UserId, date: string, mission: string): void {
  run("INSERT OR REPLACE INTO intentions(user_id,date,mission) VALUES(?,?,?)", user, date, mission);
}
