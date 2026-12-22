import { PracticePage } from "@/client/practice/PracticePage";
import { getPractice } from "@/server/practice/practice";
import { dateParam, requireMe, type PageProps } from "../../page-params";

export default async function Page({ searchParams }: PageProps) {
  const me = await requireMe();
  const date = (await dateParam(searchParams, "/practice")) ?? me.today;
  return <PracticePage key={date} initial={getPractice(me.id, date)} />;
}
