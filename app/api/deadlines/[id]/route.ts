import { remove, update } from "@/server/http/handlers";
import { deleteDeadline, updateDeadline } from "@/server/week/deadlines";
import { DEADLINE_FIELDS } from "@/server/week/fields";

export const PATCH = update(DEADLINE_FIELDS, ({ id }, patch) => updateDeadline(id, patch));
export const DELETE = remove(({ id }) => deleteDeadline(id));
