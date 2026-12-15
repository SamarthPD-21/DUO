import { TZ } from "../../lib/server/config";
import { todayInTz } from "../../lib/server/time";
import { isIsoDate } from "../../lib/server/judges/activity";
import type { UserId } from "../../lib/types";

export const USERS: readonly UserId[] = ["samu", "sansu"];

export class UsageError extends Error {}

export function parseArguments(args: string[]): { users: UserId[]; date: string; json: boolean } {
  let json = false;
  const values: string[] = [];
  for (const arg of args) {
    if (arg === "--json") {
      json = true;
    } else if (arg.startsWith("--")) {
      throw new UsageError(`Unknown option: ${arg}`);
    } else {
      values.push(arg);
    }
  }

  if (values.length > 2) throw new UsageError("Too many arguments");
  let users: UserId[];
  if (values.length === 1 && isIsoDate(values[0])) return { users: [...USERS], date: values[0], json };
  if (values.length === 0) {
    users = [...USERS];
  } else if (values[0] === "samu" || values[0] === "sansu") {
    users = [values[0]];
  } else {
    throw new UsageError("Person must be samu or sansu");
  }
  const date = values[1] ?? todayInTz(new Date(), TZ);
  if (!isIsoDate(date)) throw new UsageError("Date must be a real date in YYYY-MM-DD format");
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  } catch {
    throw new UsageError(`Invalid DUO_TZ timezone: ${TZ}`);
  }
  return { users, date, json };
}
