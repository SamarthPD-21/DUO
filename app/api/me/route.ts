import { meFor } from "@/server/auth/identity";
import { read } from "@/server/http/handlers";

export const GET = read(({ user }) => meFor(user));
