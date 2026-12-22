import { WeekPage } from "@/client/week/WeekPage";
import { shiftDate, weekdayOf } from "@/server/time";
import { getWeek } from "@/server/week/week";
import { dateParam, requireMe, type PageProps } from "../../page-params";

export default async function Page({ searchParams }: PageProps) {
  const me = await requireMe();
  const chosen = await dateParam(searchParams, "/week");
  const date = chosen ?? me.today;
  const monday = shiftDate(date, 1 - weekdayOf(date));
  return (
    <WeekPage
      key={date}
      initial={getWeek(me.id, monday)}
      selectedDate={date}
      explicitDate={chosen !== null}
    />
  );
}
