import { remove, update } from "@/server/http/handlers";
import { deleteClass, updateClass } from "@/server/week/classes";
import { CLASS_FIELDS } from "@/server/week/fields";

export const PATCH = update(CLASS_FIELDS, ({ id }, patch) => updateClass(id, patch));
export const DELETE = remove(({ id }) => deleteClass(id));
