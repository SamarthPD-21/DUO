import { remove, update } from "@/server/http/handlers";
import { PROBLEM_FIELDS } from "@/server/practice/fields";
import { deleteProblem, updateProblem } from "@/server/practice/problems";

export const PATCH = update(PROBLEM_FIELDS, ({ user, id }, patch) => updateProblem(user, id, patch));
export const DELETE = remove(({ user, id }) => deleteProblem(user, id));
