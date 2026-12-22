import { read } from "@/server/http/handlers";
import { getPracticeHistory } from "@/server/practice/practice";

export const GET = read(({ user }) => getPracticeHistory(user));
