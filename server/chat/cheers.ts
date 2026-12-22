import { all, insert, one, run } from "@/server/db";
import { partnerOf } from "@/server/people";
import type { Cheer, Page, UserId } from "@/shared/types";

const PAGE_SIZE = 30;

type Row = Omit<Cheer, "seen"> & { seen: number };

const SELECT = `SELECT id,from_user AS fromUser,to_user AS toUser,message,created_at AS createdAt,seen
  FROM cheers`;
const fromRow = (row: Row): Cheer => ({ ...row, seen: row.seen === 1 });

/** The conversation, newest first, one page at a time. */
export function listCheers(user: UserId, before = Number.MAX_SAFE_INTEGER): Page<Cheer> {
  const rows = all<Row>(
    `${SELECT} WHERE (from_user=? OR to_user=?) AND id<? ORDER BY id DESC LIMIT ?`,
    user,
    user,
    before,
    PAGE_SIZE + 1,
  );
  const items = rows.slice(0, PAGE_SIZE).map(fromRow);
  return { items, next: rows.length > PAGE_SIZE ? items[PAGE_SIZE - 1].id : null };
}

export function latestCheer(user: UserId): Cheer | null {
  const row = one<Row>(`${SELECT} WHERE from_user=? OR to_user=? ORDER BY id DESC LIMIT 1`, user, user);
  return row ? fromRow(row) : null;
}

export function countUnread(user: UserId): number {
  return one<{ n: number }>("SELECT COUNT(*) AS n FROM cheers WHERE to_user=? AND seen=0", user)!.n;
}

export function createCheer(user: UserId, message: string): Cheer {
  const id = insert("cheers", {
    from_user: user,
    to_user: partnerOf(user),
    message,
    created_at: Date.now(),
    seen: false,
  });
  return fromRow(one<Row>(`${SELECT} WHERE id=?`, id)!);
}

export function markCheerSeen(user: UserId, id: number): boolean {
  return run("UPDATE cheers SET seen=1 WHERE id=? AND to_user=?", id, user).changes === 1;
}
