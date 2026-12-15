import { todayInTz } from "../time";
import { getDb, one, all, run, tx } from "../db";
import type { U, Block, BlockIn } from "../../types";
type Row = {
  id: number;
  user_id: U;
  track_id: number | null;
  date: string;
  start_time: string;
  end_time: string;
  title: string;
  kind: "focus" | "dsa" | "class" | "other";
  done: number;
  created_at: number;
};
function map(r: Row): Block {
  return {
    id: r.id,
    userId: r.user_id,
    trackId: r.track_id,
    date: r.date,
    start: r.start_time,
    end: r.end_time,
    title: r.title,
    kind: r.kind,
    done: r.done === 1,
    createdAt: r.created_at,
  };
}
export function listBlocks(date: string): Block[] {
  return all<Row>(getDb(), "SELECT * FROM blocks WHERE date=? ORDER BY start_time,id", date).map(map);
}
export function getBlock(user: U, id: number): Block | null {
  const r = one<Row>(getDb(), "SELECT * FROM blocks WHERE id=? AND user_id=?", id, user);
  return r ? map(r) : null;
}
export function createBlock(user: U, input: BlockIn): Block | null {
  const db = getDb();
  if (input.start >= input.end) throw new Error("invalid");
  if (
    input.trackId != null &&
    !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", input.trackId, user)
  )
    return null;
  const r = run(
    db,
    `INSERT INTO blocks(user_id,date,start_time,end_time,title,track_id,kind,done,created_at) VALUES(?,?,?,
      ?,?,?,?,?,?)`,
    user,
    input.date,
    input.start,
    input.end,
    input.title,
    input.trackId ?? null,
    input.kind,
    0,
    Date.now(),
  );
  return getBlock(user, Number(r.lastInsertRowid));
}
export function updateBlock(
  user: U,
  id: number,
  patch: Partial<BlockIn & { done: boolean }>,
): Block | null {
  const db = getDb();
  return tx(db, () => {
    const before = one<Row>(db, "SELECT * FROM blocks WHERE id=? AND user_id=?", id, user);
    if (!before) return null;
    const date = patch.date ?? before.date,
      start = patch.start ?? before.start_time,
      end = patch.end ?? before.end_time,
      track = patch.trackId === undefined ? before.track_id : patch.trackId;
    if (start >= end) throw new Error("invalid");
    if (track != null && !one(db, "SELECT 1 FROM tracks WHERE id=? AND user_id=?", track, user))
      return null;
    if ((patch.done ?? before.done === 1) && date > todayInTz(new Date(Date.now())))
      throw new Error("invalid");
    const vals: (string | number | null)[] = [];
    const fields: string[] = [];
    for (const [column, key] of [
      ["date", "date"],
      ["start_time", "start"],
      ["end_time", "end"],
      ["title", "title"],
      ["track_id", "trackId"],
      ["kind", "kind"],
    ] as const) {
      if (patch[key] !== undefined) {
        fields.push(`${column}=?`);
        vals.push(patch[key] === undefined || patch[key] == null ? null : patch[key]);
      }
    }
    if (patch.done !== undefined) {
      fields.push("done=?");
      vals.push(patch.done ? 1 : 0);
    }
    if (!fields.length) return getBlock(user, id);
    vals.push(id, user);
    run(db, `UPDATE blocks SET ${fields.join(",")} WHERE id=? AND user_id=?`, ...vals);
    return getBlock(user, id);
  });
}
export function deleteBlock(user: U, id: number): boolean {
  if (!getBlock(user, id)) return false;
  run(getDb(), "DELETE FROM blocks WHERE id=? AND user_id=?", id, user);
  return true;
}
