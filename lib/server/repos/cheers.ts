import { getDb, one, all, run } from "../db";
import type { U, Cheer, Page } from "../../types";
type Row = { id: number; from_user: U; to_user: U; message: string; created_at: number; seen: number };
function map(r: Row): Cheer {
  return {
    id: r.id,
    fromUser: r.from_user,
    toUser: r.to_user,
    message: r.message,
    createdAt: r.created_at,
    seen: r.seen === 1,
  };
}
export function listCheers(user: U, before?: number): Page<Cheer> {
  const params: (string | number)[] = [user, user];
  let sql = "SELECT * FROM cheers WHERE (from_user=? OR to_user=?)";
  if (before !== undefined) {
    sql += " AND id<?";
    params.push(before);
  }
  sql += " ORDER BY id DESC LIMIT 31";
  const rows = all<Row>(getDb(), sql, ...params);
  const more = rows.length > 30;
  const items = rows.slice(0, 30).map(map);
  return { items, next: more ? (items.at(-1)?.id ?? null) : null };
}
export function createCheer(user: U, message: string): Cheer {
  const partner: U = user === "samu" ? "sansu" : "samu";
  const db = getDb();
  const result = run(
    db,
    "INSERT INTO cheers(from_user,to_user,message,created_at,seen) VALUES(?,?,?, ?,0)",
    user,
    partner,
    message,
    Date.now(),
  );
  return map(one<Row>(db, "SELECT * FROM cheers WHERE id=?", Number(result.lastInsertRowid))!);
}
export function markCheerSeen(user: U, id: number): boolean {
  const r = one<{ id: number }>(getDb(), "SELECT id FROM cheers WHERE id=? AND to_user=?", id, user);
  if (!r) return false;
  run(getDb(), "UPDATE cheers SET seen=1 WHERE id=? AND to_user=?", id, user);
  return true;
}
