import { idParam, int, oneOf } from "@/server/http/fields";
import { action } from "@/server/http/handlers";
import { reviewProblem } from "@/server/practice/problems";

export const POST = action({ action: oneOf("done", "again"), stage: int(0, 3) }, ({ user, params }, input) =>
  reviewProblem(user, idParam(params.id), input.action, input.stage),
);
