import { boolean } from "@/server/http/fields";
import { remove, update } from "@/server/http/handlers";
import { TASK_FIELDS } from "@/server/today/fields";
import { deleteTask, updateTask } from "@/server/today/tasks";

export const PATCH = update({ ...TASK_FIELDS, done: boolean }, ({ user, id }, patch) =>
  updateTask(user, id, patch),
);
export const DELETE = remove(({ user, id }) => deleteTask(user, id));
