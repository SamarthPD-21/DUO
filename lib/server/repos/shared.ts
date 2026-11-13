import type { DatabaseSync } from "node:sqlite";
import { one } from "../db";
import type { UserId } from "../../types";

export function ownsTrack(
  db: DatabaseSync,
  user: UserId,
  trackId: number | null,
): boolean {
  if (trackId === null) return true;
  return Boolean(
    one(db, "SELECT id FROM tracks WHERE id=? AND user_id=?", trackId, user),
  );
}

export type PatchValue = string | number | null;

export function buildSet<T extends string>(
  patch: Partial<Record<T, PatchValue>>,
  columns: Record<T, string>,
): { assignments: string; values: PatchValue[] } {
  const entries = Object.entries(patch).filter(
    (entry): entry is [T, PatchValue] => entry[1] !== undefined,
  );
  return {
    assignments: entries.map(([key]) => `${columns[key]}=?`).join(","),
    values: entries.map(([, value]) => value),
  };
}
