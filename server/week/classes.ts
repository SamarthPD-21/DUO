import { all, insert, one, run, tx, update } from "@/server/db";
import { invalid } from "@/server/errors";
import type { ClassInput, ClassSlot, UserId } from "@/shared/types";

/** The weekly timetable is shared: either person may change any class. */

const SELECT = `SELECT id,title,weekday,start_time AS start,end_time AS end,location,who,note,
  created_by AS createdBy,created_at AS createdAt FROM classes`;

function toColumns(input: Partial<ClassInput>) {
  return {
    title: input.title,
    weekday: input.weekday,
    start_time: input.start,
    end_time: input.end,
    location: input.location,
    who: input.who,
    note: input.note,
  };
}

const getClass = (id: number) => one<ClassSlot>(`${SELECT} WHERE id=?`, id) ?? null;

export function listClasses(): ClassSlot[] {
  return all<ClassSlot>(`${SELECT} ORDER BY weekday,start_time,id`);
}

export function createClass(user: UserId, input: ClassInput): ClassSlot {
  if (input.start >= input.end) throw invalid("end");
  return getClass(insert("classes", { ...toColumns(input), created_by: user, created_at: Date.now() }))!;
}

export function updateClass(id: number, patch: Partial<ClassInput>): ClassSlot | null {
  return tx(() => {
    const before = getClass(id);
    if (!before) return null;
    const after = { ...before, ...patch };
    if (after.start >= after.end) throw invalid("end");
    update("classes", id, toColumns(patch));
    return getClass(id);
  });
}

export function deleteClass(id: number): boolean {
  return run("DELETE FROM classes WHERE id=?", id).changes === 1;
}
