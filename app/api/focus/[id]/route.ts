import { remove } from "@/server/http/handlers";
import { deleteFocus } from "@/server/today/focus";

export const DELETE = remove(({ user, id }) => deleteFocus(user, id));
