import { all, getDb, one, run, tx } from "../db";
import type { TrackRow } from "../db/rows";
import type { UserId } from "../../types";
import { toTrack } from "./mappers";

export function listTracks(user: UserId) { return all<TrackRow>(getDb(), "SELECT * FROM tracks WHERE user_id=? ORDER BY sort,id", user).map(toTrack); }
export function getTrack(user: UserId, id: number) { const row = one<TrackRow>(getDb(), "SELECT * FROM tracks WHERE user_id=? AND id=?", user, id); return row ? toTrack(row) : null; }
export function createTrack(user: UserId, input: { name: string; emoji: string; color: string }) {
  const db = getDb();
  return tx(db, () => {
    const sort = Number(one<{ n: number }>(db, "SELECT COALESCE(MAX(sort),-1)+1 n FROM tracks WHERE user_id=?", user)?.n ?? 0);
    const id = Number(run(db, "INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)", user, input.name, input.emoji, input.color, sort).lastInsertRowid);
    return getTrack(user, id);
  });
}
export interface TrackPatch { name?: string; emoji?: string; color?: string }
export function updateTrack(user: UserId, id: number, patch: TrackPatch) {
  const columns: Array<[string, string]> = [];
  if (patch.name !== undefined) columns.push(["name", patch.name]);
  if (patch.emoji !== undefined) columns.push(["emoji", patch.emoji]);
  if (patch.color !== undefined) columns.push(["color", patch.color]);
  if (columns.length > 0) {
    const db = getDb();
    run(db, `UPDATE tracks SET ${columns.map(([column]) => `${column}=?`).join(",")} WHERE user_id=? AND id=?`, ...columns.map(([, value]) => value), user, id);
  }
  return getTrack(user, id);
}
export function deleteTrack(user: UserId, id: number): boolean { return run(getDb(), "DELETE FROM tracks WHERE user_id=? AND id=?", user, id).changes > 0; }
