import { boolean, text } from "@/server/http/fields";
import { remove, update } from "@/server/http/handlers";
import { deleteMilestone, updateMilestone } from "@/server/week/goals";

export const PATCH = update({ title: text(200), done: boolean }, ({ user, id }, patch) =>
  updateMilestone(user, id, patch),
);
export const DELETE = remove(({ user, id }) => deleteMilestone(user, id));
