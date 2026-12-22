import { int } from "@/server/http/fields";
import { action } from "@/server/http/handlers";
import { setTarget } from "@/server/practice/solves";

/** How many problems to solve each day. */
export const PUT = action({ target: int(1, 20) }, ({ user }, { target }) => {
  setTarget(user, target);
  return { target };
});
