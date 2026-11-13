import { all, getDb, one, run, tx } from "../db";
import type { CheerRow } from "../db/rows";
import type { UserId } from "../../types";
import { toCheer } from "./mappers";

export function listCheers(user: UserId) { return all<CheerRow>(getDb(), "SELECT * FROM cheers WHERE to_user=? ORDER BY created_at DESC,id DESC LIMIT 20", user).map(toCheer); }
export function createCheer(user: UserId, partner: UserId, message: string) {
  const db = getDb();
  return tx(db, () => {
    const id = Number(run(db, "INSERT INTO cheers(from_user,to_user,message,created_at) VALUES(?,?,?,?)", user, partner, message, Date.now()).lastInsertRowid);
    const row = one<CheerRow>(db, "SELECT * FROM cheers WHERE id=? AND from_user=?", id, user);
    return row ? toCheer(row) : null;
  });
}
export function markCheerSeen(user: UserId, id: number): boolean { return run(getDb(), "UPDATE cheers SET seen=1 WHERE to_user=? AND id=?", user, id).changes > 0; }
