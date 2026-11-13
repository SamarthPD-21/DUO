import { all, getDb, one, run, tx } from "../db";
import type { DeadlineRow } from "../db/rows";
import { toDeadline } from "./mappers";
import { buildSet } from "./shared";

export function listDeadlines(today?: string) {
  const rows = all<DeadlineRow>(
    getDb(),
    "SELECT * FROM deadlines ORDER BY date,id",
  );
  return rows.map((row) => toDeadline(row, today));
}

export function getDeadline(id: number) {
  const row = one<DeadlineRow>(getDb(), "SELECT * FROM deadlines WHERE id=?", id);
  return row ? toDeadline(row) : null;
}

export function createDeadline(input: {
  title: string;
  date: string;
  who: DeadlineRow["who"];
  note: string;
  isEstimate: boolean;
}) {
  const db = getDb();
  return tx(db, () => {
    const result = run(
      db,
      `INSERT INTO deadlines(title,date,who,note,is_estimate)
       VALUES(?,?,?,?,?)`,
      input.title,
      input.date,
      input.who,
      input.note,
      input.isEstimate ? 1 : 0,
    );
    return getDeadline(Number(result.lastInsertRowid));
  });
}

export interface DeadlinePatch {
  title?: string;
  date?: string;
  who?: DeadlineRow["who"];
  note?: string;
  isEstimate?: boolean;
}

export function updateDeadline(id: number, patch: DeadlinePatch) {
  const set = buildSet(
    {
      title: patch.title,
      date: patch.date,
      who: patch.who,
      note: patch.note,
      isEstimate: patch.isEstimate === undefined
        ? undefined
        : patch.isEstimate
          ? 1
          : 0,
    },
    {
      title: "title",
      date: "date",
      who: "who",
      note: "note",
      isEstimate: "is_estimate",
    },
  );
  if (set.assignments) {
    run(
      getDb(),
      `UPDATE deadlines SET ${set.assignments} WHERE id=?`,
      ...set.values,
      id,
    );
  }
  return getDeadline(id);
}

export function deleteDeadline(id: number): boolean {
  return run(getDb(), "DELETE FROM deadlines WHERE id=?", id).changes > 0;
}
