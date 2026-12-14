import type { TimeBlock, TimeBlockInput, TimeBlockPatch, UserId } from "../../types";
import { all, getDb, one, run, tx } from "../db";
import { ownsTrack, buildSet } from "./shared";

interface BlockRow {
  id: number;
  user_id: UserId;
  date: string;
  start_time: string;
  end_time: string;
  title: string;
  track_id: number | null;
  kind: TimeBlock["kind"];
  done: number;
  created_at: number;
}

function mapBlock(row: BlockRow): TimeBlock {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    start: row.start_time,
    end: row.end_time,
    title: row.title,
    trackId: row.track_id,
    kind: row.kind,
    done: row.done === 1,
    createdAt: row.created_at,
  };
}

export function listBlocks(from: string, to: string): TimeBlock[] {
  return all<BlockRow>(
    getDb(),
    "SELECT * FROM time_blocks WHERE date BETWEEN ? AND ? ORDER BY date,start_time,id",
    from,
    to,
  ).map(mapBlock);
}

export function createBlock(user: UserId, input: TimeBlockInput, now = Date.now()): TimeBlock | null {
  const db = getDb();
  if (!ownsTrack(db, user, input.trackId ?? null)) return null;
  const result = run(
    db,
    `INSERT INTO time_blocks(user_id,date,start_time,end_time,title,track_id,kind,done,created_at)
     VALUES(?,?,?,?,?,?,?,0,?)`,
    user,
    input.date,
    input.start,
    input.end,
    input.title,
    input.trackId ?? null,
    input.kind,
    now,
  );
  const row = one<BlockRow>(
    db,
    "SELECT * FROM time_blocks WHERE user_id=? AND id=?",
    user,
    Number(result.lastInsertRowid),
  );
  if (!row) throw new Error("Inserted time block could not be loaded");
  return mapBlock(row);
}

export function getBlock(user: UserId, id: number): TimeBlock | null {
  const row = one<BlockRow>(
    getDb(),
    "SELECT * FROM time_blocks WHERE user_id=? AND id=?",
    user,
    id,
  );
  return row ? mapBlock(row) : null;
}

export function updateBlock(
  user: UserId,
  id: number,
  patch: TimeBlockPatch,
): TimeBlock | "times" | null {
  const db = getDb();
  if (patch.trackId !== undefined && !ownsTrack(db, user, patch.trackId)) return null;
  return tx(db, () => {
    const existing = getBlock(user, id);
    if (!existing) return null;
    if ((patch.start ?? existing.start) >= (patch.end ?? existing.end)) return "times";
    const set = buildSet(
      {
        date: patch.date,
        start: patch.start,
        end: patch.end,
        title: patch.title,
        trackId: patch.trackId,
        kind: patch.kind,
        done: patch.done === undefined ? undefined : patch.done ? 1 : 0,
      },
      {
        date: "date",
        start: "start_time",
        end: "end_time",
        title: "title",
        trackId: "track_id",
        kind: "kind",
        done: "done",
      },
    );
    if (set.assignments) {
      const result = run(
        db,
        `UPDATE time_blocks SET ${set.assignments} WHERE user_id=? AND id=?`,
        ...set.values,
        user,
        id,
      );
      if (!result.changes) return null;
    }
    return getBlock(user, id);
  });
}

export function deleteBlock(user: UserId, id: number): boolean {
  return run(getDb(), "DELETE FROM time_blocks WHERE user_id=? AND id=?", user, id).changes > 0;
}
