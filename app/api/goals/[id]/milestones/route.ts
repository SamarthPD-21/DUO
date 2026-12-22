import { idParam, text } from "@/server/http/fields";
import { create } from "@/server/http/handlers";
import { createMilestone } from "@/server/week/goals";

export const POST = create({ title: text(200) }, ({ user, params }, { title }) =>
  createMilestone(user, idParam(params.id), title),
);
