import { date } from "@/server/http/fields";
import { read } from "@/server/http/handlers";
import { getDay } from "@/server/today/day";

export const GET = read(({ user, query }) => getDay(user, date(query.get("date"), "date")), ["date"]);
