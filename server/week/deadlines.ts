import { all, insert, one, run, update } from "@/server/db";
import type { Deadline, DeadlineInput } from "@/shared/types";

/** Deadlines are shared: either person may change any of them. */

type Row = Omit<Deadline, "isEstimate"> & { isEstimate: number };

const SELECT = "SELECT id,title,date,who,note,is_estimate AS isEstimate FROM deadlines";
const fromRow = (row: Row): Deadline => ({ ...row, isEstimate: row.isEstimate === 1 });

function toColumns(input: Partial<DeadlineInput>) {
  return {
    title: input.title,
    date: input.date,
    who: input.who,
    note: input.note,
    is_estimate: input.isEstimate,
  };
}

function getDeadline(id: number): Deadline | null {
  const row = one<Row>(`${SELECT} WHERE id=?`, id);
  return row ? fromRow(row) : null;
}

export function listDeadlines(): Deadline[] {
  return all<Row>(`${SELECT} ORDER BY date,id`).map(fromRow);
}

export function createDeadline(input: DeadlineInput): Deadline {
  return getDeadline(insert("deadlines", toColumns(input)))!;
}

export function updateDeadline(id: number, patch: Partial<DeadlineInput>): Deadline | null {
  update("deadlines", id, toColumns(patch));
  return getDeadline(id);
}

export function deleteDeadline(id: number): boolean {
  return run("DELETE FROM deadlines WHERE id=?", id).changes === 1;
}
