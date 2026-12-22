import { all, insert, one, run, tx, update } from "@/server/db";
import { invalid } from "@/server/errors";
import { todayInZone } from "@/server/time";
import { requireTrack } from "@/server/today/tracks";
import type { Block, BlockInput, UserId } from "@/shared/types";

type Row = Omit<Block, "done"> & { done: number };

const SELECT = `SELECT id,user_id AS userId,track_id AS trackId,date,start_time AS start,end_time AS end,title,
  kind,done,created_at AS createdAt FROM blocks`;
const fromRow = (row: Row): Block => ({ ...row, done: row.done === 1 });

function toColumns(input: Partial<BlockInput & { done: boolean }>) {
  return {
    date: input.date,
    start_time: input.start,
    end_time: input.end,
    title: input.title,
    track_id: input.trackId,
    kind: input.kind,
    done: input.done,
  };
}

function getBlock(user: UserId, id: number): Block | null {
  const row = one<Row>(`${SELECT} WHERE id=? AND user_id=?`, id, user);
  return row ? fromRow(row) : null;
}

/** Both people's planned time on a date. */
export function listBlocks(date: string): Block[] {
  return all<Row>(`${SELECT} WHERE date=? ORDER BY start_time,id`, date).map(fromRow);
}

function check(user: UserId, block: BlockInput & { done: boolean }) {
  if (block.start >= block.end) throw invalid("end");
  if (block.done && block.date > todayInZone()) throw invalid("done");
  requireTrack(user, block.trackId);
}

export function createBlock(user: UserId, input: BlockInput): Block {
  check(user, { ...input, done: false });
  const id = insert("blocks", { ...toColumns(input), user_id: user, done: false, created_at: Date.now() });
  return getBlock(user, id)!;
}

export function updateBlock(
  user: UserId,
  id: number,
  patch: Partial<BlockInput & { done: boolean }>,
): Block | null {
  return tx(() => {
    const before = getBlock(user, id);
    if (!before) return null;
    check(user, { ...before, ...patch });
    update("blocks", id, toColumns(patch));
    return getBlock(user, id);
  });
}

export function deleteBlock(user: UserId, id: number): boolean {
  return run("DELETE FROM blocks WHERE id=? AND user_id=?", id, user).changes === 1;
}
