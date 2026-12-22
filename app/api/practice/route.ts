import { date } from "@/server/http/fields";
import { read } from "@/server/http/handlers";
import { getPractice } from "@/server/practice/practice";

export const GET = read(({ user, query }) => getPractice(user, date(query.get("date"), "date")), ["date"]);
