import { create, read } from "@/server/http/handlers";
import { createClass, listClasses } from "@/server/week/classes";
import { CLASS_FIELDS } from "@/server/week/fields";

export const GET = read(() => listClasses());
export const POST = create(CLASS_FIELDS, ({ user }, input) => createClass(user, input));
