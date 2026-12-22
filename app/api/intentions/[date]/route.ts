import { date, optionalText } from "@/server/http/fields";
import { action } from "@/server/http/handlers";
import { setIntention } from "@/server/today/intentions";

export const PUT = action({ mission: optionalText(140) }, ({ user, params }, { mission }) =>
  setIntention(user, date(params.date, "date"), mission),
);
