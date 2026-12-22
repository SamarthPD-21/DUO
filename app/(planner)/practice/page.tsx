import { PracticePage } from "@/client/practice/PracticePage";
import { getPractice } from "@/server/practice/practice";
import { dateParam, requireMe, type PageProps } from "../../page-params";

export default async function Page({ searchParams }: PageProps) {
  const me = await requireMe();
  const chosen = await dateParam(searchParams, "/practice");
  const date = chosen ?? me.today;
  return <PracticePage key={date} initial={getPractice(me.id, date)} explicitDate={chosen !== null} />;
}
