/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { boolean, date, oneOf, text } from "@/lib/server/validate";
import { todayInTz } from "@/lib/server/stats";
type C = {
  params: Promise<{
    id: string;
  }>;
};
const idOf = (s: string) => /^\d+$/.test(s) ? Number(s) : 0;
const shape = (r: any) => ({
  id: Number(r.id),
  title: r.title,
  date: r.date,
  who: r.who,
  note: r.note,
  isEstimate: !!r.is_estimate,
  daysLeft: Math.round(
    (Date.parse(`${r.date}T00:00:00Z`) -
      Date.parse(`${todayInTz()}T00:00:00Z`)) / 86400000,
  ),
});
export async function PATCH(req: Request, { params }: C) {
  return route(async () => {
    await requireUser();
    const id = idOf((await params).id), b = await body(req);
    if (!getDb().prepare("SELECT id FROM deadlines WHERE id=?").get(id)) {
      throw new HttpError(404, "not found");
    }
    const x: Array<[
      string,
      unknown,
    ]> = [];
    if (b.title !== undefined) {
      x.push(["title", text(b.title, "title", 200)]);
    }
    if (b.date !== undefined) {
      x.push(["date", date(b.date)]);
    }
    if (b.who !== undefined) {
      x.push(["who", oneOf(b.who, "who", ["samu", "sansu", "both"] as const)]);
    }
    if (b.note !== undefined) {
      x.push(["note", text(b.note, "note", 2000, false)]);
    }
    if (b.isEstimate !== undefined) {
      const estimate = boolean(b.isEstimate, "isEstimate");
      x.push(["is_estimate", estimate ? 1 : 0]);
    }
    if (x.length) {
      getDb().prepare(
        `UPDATE deadlines SET ${
          x.map((y) => `${y[0]}=?`).join(",")
        } WHERE id=?`,
      ).run(...x.map((y) => y[1]), id);
    }
    return shape(getDb().prepare("SELECT * FROM deadlines WHERE id=?").get(id));
  });
}
export async function DELETE(_r: Request, { params }: C) {
  return route(async () => {
    await requireUser();
    const x = getDb().prepare("DELETE FROM deadlines WHERE id=?").run(
      idOf((await params).id),
    );
    if (!x.changes) {
      throw new HttpError(404, "not found");
    }
    return { ok: true };
  });
}
