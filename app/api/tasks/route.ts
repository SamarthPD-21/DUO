import { create } from "@/server/http/handlers";
import { TASK_FIELDS } from "@/server/today/fields";
import { createTask } from "@/server/today/tasks";

export const POST = create(TASK_FIELDS, ({ user }, input) => createTask(user, input));
