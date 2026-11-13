import { all, getDb, one, run, tx } from "../db";
import type { DeadlineRow } from "../db/rows";
import { toDeadline } from "./mappers";

export function listDeadlines(today?: string) {
  const rows = all<DeadlineRow>(getDb(), "SELECT * FROM deadlines ORDER BY date,id");
  return rows.map((row) => toDeadline(row, today));
}
export function getDeadline(id: number) { const row = one<DeadlineRow>(getDb(), "SELECT * FROM deadlines WHERE id=?", id); return row ? toDeadline(row) : null; }
export function createDeadline(input: { title: string; date: string; who: DeadlineRow["who"]; note: string; isEstimate: boolean }) {
  const db = getDb();
  return tx(db, () => {
    const id = Number(run(db, "INSERT INTO deadlines(title,date,who,note,is_estimate) VALUES(?,?,?,?,?)", input.title, input.date, input.who, input.note, input.isEstimate ? 1 : 0).lastInsertRowid);
    return getDeadline(id);
  });
}
export interface DeadlinePatch { title?: string; date?: string; who?: DeadlineRow["who"]; note?: string; isEstimate?: boolean }
export function updateDeadline(id: number, patch: DeadlinePatch) {
  const fields: Array<[string, string | number]> = [];
  if (patch.title !== undefined) fields.push(["title", patch.title]);
  if (patch.date !== undefined) fields.push(["date", patch.date]);
  if (patch.who !== undefined) fields.push(["who", patch.who]);
  if (patch.note !== undefined) fields.push(["note", patch.note]);
  if (patch.isEstimate !== undefined) fields.push(["is_estimate", patch.isEstimate ? 1 : 0]);
  if (fields.length > 0) run(getDb(), `UPDATE deadlines SET ${fields.map(([column]) => `${column}=?`).join(",")} WHERE id=?`, ...fields.map(([, value]) => value), id);
  return getDeadline(id);
}
export function deleteDeadline(id: number): boolean { return run(getDb(), "DELETE FROM deadlines WHERE id=?", id).changes > 0; }
