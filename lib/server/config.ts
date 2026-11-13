import { readFileSync } from "node:fs";
import { join } from "node:path";
export const DATA_DIR = process.env.DUO_DATA_DIR || join(process.cwd(), "data");
export const DB_PATH = join(DATA_DIR, "duo.db");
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
export function getPasswordRecords(): PasswordRecords {
  const records: PasswordRecords = {};
  const file = join(DATA_DIR, "auth.json");
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as PasswordRecords;
    if (parsed.samu?.salt && parsed.samu.hash) {
      records.samu = parsed.samu;
    }
    if (parsed.sansu?.salt && parsed.sansu.hash) {
      records.sansu = parsed.sansu;
    }
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return records;
    throw error;
  }
  return records;
}
