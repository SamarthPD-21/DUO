import { getDb, one, all, run } from "../db";
import type { Deadline, DeadlineIn } from "../../types";
export function listDeadlines(): Deadline[] {
  return all<Deadline>(
    getDb(),
    "SELECT id,title,date,who,note,is_estimate AS isEstimate FROM deadlines ORDER BY date,id",
  ).map((r) => ({ ...r, isEstimate: Boolean(r.isEstimate) }));
}
export function getDeadline(id: number): Deadline | null {
  const r = one<{
    id: number;
    title: string;
    date: string;
    who: "samu" | "sansu" | "both";
    note: string;
    isEstimate: number;
  }>(getDb(), "SELECT id,title,date,who,note,is_estimate AS isEstimate FROM deadlines WHERE id=?", id);
  return r ? { ...r, isEstimate: r.isEstimate === 1 } : null;
}
export function createDeadline(input: DeadlineIn): Deadline {
  const r = run(
    getDb(),
    "INSERT INTO deadlines(title,date,who,note,is_estimate) VALUES(?,?,?,?,?)",
    input.title,
    input.date,
    input.who,
    input.note,
    input.isEstimate ? 1 : 0,
  );
  return getDeadline(Number(r.lastInsertRowid))!;
}
export function updateDeadline(id: number, patch: Partial<DeadlineIn>): Deadline | null {
  if (!getDeadline(id)) return null;
  const entries: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [column, key] of [
    ["title", "title"],
    ["date", "date"],
    ["who", "who"],
    ["note", "note"],
    ["is_estimate", "isEstimate"],
  ] as const) {
    if (patch[key] !== undefined) {
      entries.push(`${column}=?`);
      vals.push(key === "isEstimate" ? (patch[key] ? 1 : 0) : (patch[key] ?? null));
    }
  }
  if (!entries.length) return getDeadline(id);
  vals.push(id);
  run(getDb(), `UPDATE deadlines SET ${entries.join(",")} WHERE id=?`, ...vals);
  return getDeadline(id);
}
export function deleteDeadline(id: number): boolean {
  if (!getDeadline(id)) return false;
  run(getDb(), "DELETE FROM deadlines WHERE id=?", id);
  return true;
}
