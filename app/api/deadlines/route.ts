import { create, read } from "@/server/http/handlers";
import { createDeadline, listDeadlines } from "@/server/week/deadlines";
import { DEADLINE_FIELDS } from "@/server/week/fields";

export const GET = read(() => listDeadlines());
export const POST = create(DEADLINE_FIELDS, (_, input) => createDeadline(input));
