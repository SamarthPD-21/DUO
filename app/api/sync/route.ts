import { AppError } from "@/server/errors";
import { boolean } from "@/server/http/fields";
import { action } from "@/server/http/handlers";
import { schedule } from "@/server/practice/judges/sync";

/** Fetches new solves from the judges. `force` skips the usual wait between refreshes. */
export const POST = action({ force: boolean }, async ({ user }, { force }) => {
  const { rateLimited } = await schedule(user, { force });
  if (rateLimited) throw new AppError("limited", { retryAfter: 60 });
});
