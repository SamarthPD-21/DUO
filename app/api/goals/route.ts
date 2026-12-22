import { create, read } from "@/server/http/handlers";
import { createGoal, listGoals } from "@/server/week/goals";
import { GOAL_FIELDS } from "@/server/week/fields";

export const GET = read(() => listGoals());
export const POST = create(GOAL_FIELDS, ({ user }, input) => createGoal(user, input));
