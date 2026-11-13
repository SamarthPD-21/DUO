import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./config.mjs";
export { DATA_DIR, DB_PATH } from "./config.mjs";
export const TZ = process.env.DUO_TZ || "Asia/Kolkata";
export const MAX_ATTEMPTS = positiveInt(process.env.DUO_MAX_ATTEMPTS, 1);
export const LOCK_MINUTES = positiveInt(process.env.DUO_LOCK_MINUTES, 15);
export const SESSION_DAYS = 30;
export const COOKIE_NAME = "duo_session";
function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
export interface PasswordRecord {
  salt: string;
  hash: string;
}
export type PasswordRecords = Partial<Record<"samu" | "sansu", PasswordRecord>>;
function validRecord(value: unknown): value is PasswordRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<PasswordRecord>;
  return Boolean(
    typeof record.salt === "string" && /^[0-9a-f]{32}$/i.test(record.salt) &&
    typeof record.hash === "string" && /^[0-9a-f]{128}$/i.test(record.hash),
  );
}
export function getPasswordRecords(): PasswordRecords {
  const records: PasswordRecords = {};
  const file = join(DATA_DIR, "auth.json");
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as PasswordRecords;
    if (validRecord(parsed.samu)) {
      records.samu = parsed.samu;
    }
    if (validRecord(parsed.sansu)) {
      records.sansu = parsed.sansu;
    }
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return records;
    throw error;
  }
  return records;
}
