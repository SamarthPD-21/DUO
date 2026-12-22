import { cursor } from "@/server/http/fields";
import { create, read } from "@/server/http/handlers";
import { PROBLEM_FIELDS } from "@/server/practice/fields";
import { createProblem, listProblems } from "@/server/practice/problems";

export const GET = read(({ user, query }) => listProblems(user, cursor(query)), ["before"]);
export const POST = create(PROBLEM_FIELDS, ({ user }, input) => createProblem(user, input));
