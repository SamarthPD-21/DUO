import { WeekPage } from "@/client/week/WeekPage";
import { shiftDate, weekdayOf } from "@/server/time";
import { listClasses } from "@/server/week/classes";
import { listDeadlines } from "@/server/week/deadlines";
import { listGoals } from "@/server/week/goals";
import { listNotes } from "@/server/week/notes";
import { getWeek } from "@/server/week/week";
import { dateParam, requireMe, type PageProps } from "../../page-params";

export default async function Page({ searchParams }: PageProps) {
  const me = await requireMe();
  const date = (await dateParam(searchParams, "/week")) ?? me.today;
  const monday = shiftDate(date, 1 - weekdayOf(date));
  const initial = {
    week: getWeek(me.id, monday),
    classes: listClasses(),
    deadlines: listDeadlines(),
    goals: listGoals(),
    notes: listNotes(),
  };
  return <WeekPage key={date} initial={initial} monday={monday} initialDate={date} />;
}
