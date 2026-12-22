import { remove, update } from "@/server/http/handlers";
import { deleteGoal, updateGoal } from "@/server/week/goals";
import { GOAL_FIELDS } from "@/server/week/fields";

export const PATCH = update(GOAL_FIELDS, ({ user, id }, patch) => updateGoal(user, id, patch));
export const DELETE = remove(({ user, id }) => deleteGoal(user, id));
