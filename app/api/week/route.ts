import { monday } from "@/server/http/fields";
import { read } from "@/server/http/handlers";
import { getWeek } from "@/server/week/week";

export const GET = read(({ user, query }) => getWeek(user, monday(query.get("from"), "from")), ["from"]);
