import { invalid } from "@/server/errors";
import { handle, int, type Parser } from "@/server/http/fields";
import { parseAll, patch } from "@/server/http/handlers";
import { listJudgeStats, saveJudgeSettings } from "@/server/practice/judge-stats";
import type { Judge } from "@/shared/types";

const HANDLES: Record<Judge, Parser<string>> = { leetcode: handle, codeforces: handle, codechef: handle };

const object: Parser<Record<string, unknown>> = (value, name) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalid(name);
  return value as Record<string, unknown>;
};

/**
 * Saves only the handles sent, plus an optional daily target, all or nothing. `expectedHandles` repeats
 * what the caller last saw, so a change made elsewhere is never overwritten.
 */
export const PUT = patch(
  { ...HANDLES, target: int(1, 20), expectedHandles: object },
  ({ user }, { target, expectedHandles, ...handles }) => {
    const changed = Object.keys(handles) as Judge[];
    if (changed.length === 0 && target === undefined) throw invalid("patch");
    const expected = expectedHandles
      ? parseAll(expectedHandles, Object.fromEntries(changed.map((judge) => [judge, HANDLES[judge]])))
      : {};
    saveJudgeSettings(user, handles, target, expected);
    return listJudgeStats(user);
  },
);
