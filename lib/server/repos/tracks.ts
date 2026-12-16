import { getDb, one, all, run, tx } from "../db";
import type { U, Track } from "../../types";
export function listTracks(user: U): Track[] {
  return all<{ id: number; user_id: U; name: string; sort: number }>(
    getDb(),
    "SELECT id,user_id,name,sort FROM tracks WHERE user_id=? ORDER BY sort,id",
    user,
  ).map((r) => ({ id: r.id, userId: r.user_id, name: r.name, sort: r.sort }));
}
export function listBothTracks(): Track[] {
  return all<{ id: number; user_id: U; name: string; sort: number }>(
    getDb(),
    "SELECT id,user_id,name,sort FROM tracks ORDER BY user_id,sort,id",
  ).map((r) => ({ id: r.id, userId: r.user_id, name: r.name, sort: r.sort }));
}
function getTrack(user: U, id: number): Track | null {
  const r = one<{ id: number; user_id: U; name: string; sort: number }>(
    getDb(),
    "SELECT id,user_id,name,sort FROM tracks WHERE id=? AND user_id=?",
    id,
    user,
  );
  return r ? { id: r.id, userId: r.user_id, name: r.name, sort: r.sort } : null;
}
export function createTrack(user: U, name: string): Track {
  const db = getDb();
  const n = one<{ n: number }>(
    db,
    "SELECT COALESCE(MAX(sort),-1)+1 AS n FROM tracks WHERE user_id=?",
    user,
  )!;
  const result = run(
    db,
    "INSERT INTO tracks(user_id,name,emoji,color,sort) VALUES(?,?,?,?,?)",
    user,
    name,
    "",
    "#206149",
    n.n,
  );
  return { id: Number(result.lastInsertRowid), userId: user, name, sort: n.n };
}
export function updateTrack(
  user: U,
  id: number,
  input: { name: string } | Partial<{ name: string }>,
): Track | null {
  if (!getTrack(user, id)) return null;
  run(getDb(), "UPDATE tracks SET name=? WHERE id=? AND user_id=?", input.name ?? "", id, user);
  return getTrack(user, id);
}

/** Remove the track assignment while preserving each linked record. */
export function deleteTrack(user: U, id: number): boolean {
  const db = getDb();
  return tx(db, () => {
    if (!getTrack(user, id)) return false;
    for (const table of ["tasks", "focus", "goals", "blocks"] as const) {
      run(db, `UPDATE ${table} SET track_id=NULL WHERE user_id=? AND track_id=?`, user, id);
    }
    run(db, "DELETE FROM tracks WHERE id=? AND user_id=?", id, user);
    return true;
  });
}
