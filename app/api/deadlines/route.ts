/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, requireUser, route } from "@/lib/server/http";
import { boolean, date, oneOf, text } from "@/lib/server/validate";
import { todayInTz } from "@/lib/server/stats";
import type { UserId } from "@/lib/types";
const shape = (r: any) => ({
  id: Number(r.id),
  title: r.title,
  date: r.date,
  who: r.who as UserId | "both",
  note: r.note,
  isEstimate: !!r.is_estimate,
  daysLeft: Math.round(
    (Date.parse(`${r.date}T00:00:00Z`) -
      Date.parse(`${todayInTz()}T00:00:00Z`)) / 86400000,
  ),
});
export async function GET() {
  return route(async () => {
    await requireUser();
    return (getDb().prepare("SELECT * FROM deadlines ORDER BY date,id")
      .all() as any[]).map(shape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    await requireUser();
    const b = await body(req),
      title = text(b.title, "title", 200),
      d = date(b.date),
      who = oneOf(b.who, "who", ["samu", "sansu", "both"] as const),
      note = text(b.note ?? "", "note", 2000, false);
    const estimate = b.isEstimate === undefined
      ? false
      : boolean(b.isEstimate, "isEstimate");
    const id = Number(
      getDb().prepare(
        "INSERT INTO deadlines(title,date,who,note,is_estimate) VALUES(?,?,?,?,?)",
      ).run(title, d, who, note, estimate ? 1 : 0).lastInsertRowid,
    );
    return shape(getDb().prepare("SELECT * FROM deadlines WHERE id=?").get(id));
  });
}
