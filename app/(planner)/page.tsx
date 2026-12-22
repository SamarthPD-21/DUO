import { redirect } from "next/navigation";
import { TodayPage } from "@/client/today/TodayPage";
import { getDay } from "@/server/today/day";
import { dateParam, requireMe, type PageProps } from "../page-params";

export default async function Page({ searchParams }: PageProps) {
  const me = await requireMe();
  const chosen = await dateParam(searchParams, "/");
  if (chosen === me.today) redirect("/");
  const date = chosen ?? me.today;
  return <TodayPage key={date} initialDay={getDay(me.id, date)} />;
}
