import { invalid } from "@/server/errors";
import { boolean } from "@/server/http/fields";
import { action } from "@/server/http/handlers";
import { setContestPlan } from "@/server/practice/contests";

/** Contest ids are the platforms' own, so they are words rather than numbers. */
function contestId(id: string) {
  if (!id || [...id].length > 100 || /[\p{Cc}\s]/u.test(id)) throw invalid("id");
  return id;
}

export const PUT = action({ going: boolean }, ({ user, params }, { going }) =>
  setContestPlan(user, contestId(params.id), going),
);
