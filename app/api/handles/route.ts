import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, int, ValidationError } from "@/lib/server/validate";
import { saveJudgeSettings, listJudgeStats } from "@/lib/server/repos/judges";
import type { J } from "@/lib/types";

const JUDGES: readonly J[] = ["leetcode", "codeforces", "codechef"];

/**
 * Save only the handles that are present, plus an optional daily target, in one transaction.
 * Every field is validated before anything is written, so a bad handle never leaves a changed target.
 */
export async function PUT(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, [...JUDGES, "target"]);
    const changes = new Map<J, string>();
    for (const p of JUDGES) {
      const value = b[p];
      if (value === undefined) continue;
      if (typeof value !== "string") throw new ValidationError(`Invalid ${p}`);
      if (value !== "" && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(value))
        throw new ValidationError(`Invalid ${p}`);
      changes.set(p, value);
    }
    const target = b.target === undefined ? undefined : int(b.target, "target", 1, 20);
    if (!changes.size && target === undefined) throw new ValidationError("Invalid patch");
    saveJudgeSettings(u, changes, target);
    return listJudgeStats(u);
  });
}
