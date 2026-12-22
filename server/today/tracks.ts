import { all, insert, one, run, tx, update } from "@/server/db";
import { AppError } from "@/server/errors";
import type { Track, UserId } from "@/shared/types";

const COLUMNS = "id,user_id AS userId,name,sort";

export function listTracks(user: UserId): Track[] {
  return all<Track>(`SELECT ${COLUMNS} FROM tracks WHERE user_id=? ORDER BY sort,id`, user);
}

export function listBothTracks(): Track[] {
  return all<Track>(`SELECT ${COLUMNS} FROM tracks ORDER BY user_id,sort,id`);
}

function getTrack(user: UserId, id: number): Track | null {
  return one<Track>(`SELECT ${COLUMNS} FROM tracks WHERE id=? AND user_id=?`, id, user) ?? null;
}

/** Records can only be filed under the person's own tracks. */
export function requireTrack(user: UserId, id: number | null | undefined): void {
  if (id != null && !getTrack(user, id)) throw new AppError("missing");
}

export function createTrack(user: UserId, name: string): Track {
  const { sort } = one<{ sort: number }>(
    "SELECT COALESCE(MAX(sort),-1)+1 AS sort FROM tracks WHERE user_id=?",
    user,
  )!;
  return { id: insert("tracks", { user_id: user, name, sort }), userId: user, name, sort };
}

export function renameTrack(user: UserId, id: number, name: string): Track | null {
  if (!getTrack(user, id)) return null;
  update("tracks", id, { name });
  return getTrack(user, id);
}

/** Removes the track but keeps everything filed under it. */
export function deleteTrack(user: UserId, id: number): boolean {
  return tx(() => {
    if (!getTrack(user, id)) return false;
    for (const table of ["tasks", "focus", "goals", "blocks"]) {
      run(`UPDATE ${table} SET track_id=NULL WHERE user_id=? AND track_id=?`, user, id);
    }
    run("DELETE FROM tracks WHERE id=?", id);
    return true;
  });
}
