import { all, getDb, one, run, tx } from "../db";
import type { TrackRow } from "../db/rows";
import type { UserId } from "../../types";
import { toTrack } from "./mappers";
import { buildSet } from "./shared";

export function listTracks(user: UserId) {
  return all<TrackRow>(
    getDb(),
    "SELECT * FROM tracks WHERE user_id=? ORDER BY sort,id",
    user,
  ).map(toTrack);
}

export function getTrack(user: UserId, id: number) {
  const row = one<TrackRow>(
    getDb(),
    "SELECT * FROM tracks WHERE user_id=? AND id=?",
    user,
    id,
  );
  return row ? toTrack(row) : null;
}

export function createTrack(
  user: UserId,
  input: { name: string; emoji: string; color: string },
) {
  const db = getDb();
  return tx(db, () => {
    const row = one<{ n: number }>(
      db,
      "SELECT COALESCE(MAX(sort),-1)+1 n FROM tracks WHERE user_id=?",
      user,
    );
    const sort = Number(row?.n ?? 0);
    const result = run(
      db,
      "INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)",
      user,
      input.name,
      input.emoji,
      input.color,
      sort,
    );
    return getTrack(user, Number(result.lastInsertRowid));
  });
}

export interface TrackPatch {
  name?: string;
  emoji?: string;
  color?: string;
}

export function updateTrack(user: UserId, id: number, patch: TrackPatch) {
  const set = buildSet(patch, {
    name: "name",
    emoji: "emoji",
    color: "color",
  });
  if (set.assignments) {
    run(
      getDb(),
      `UPDATE tracks SET ${set.assignments} WHERE user_id=? AND id=?`,
      ...set.values,
      user,
      id,
    );
  }
  return getTrack(user, id);
}

export function deleteTrack(user: UserId, id: number): boolean {
  return run(
    getDb(),
    "DELETE FROM tracks WHERE user_id=? AND id=?",
    user,
    id,
  ).changes > 0;
}
