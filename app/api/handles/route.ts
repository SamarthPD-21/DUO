import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, int, ValidationError } from "@/lib/server/validate";
import { saveJudgeSettings, listJudgeStats } from "@/lib/server/repos/judges";
import type { J } from "@/lib/types";

function parseHandle(value: unknown, platform: J): string {
  if (typeof value !== "string" || (value !== "" && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(value))) {
    throw new ValidationError(`Invalid ${platform}`);
  }
  return value;
}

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
    exactKeys(b, [...JUDGES, "target", "expectedHandles"]);
    const changes = new Map<J, string>();
    for (const p of JUDGES) {
      const value = b[p];
      if (value === undefined) continue;
      changes.set(p, parseHandle(value, p));
    }
    const target = b.target === undefined ? undefined : int(b.target, "target", 1, 20);
    if (!changes.size && target === undefined) throw new ValidationError("Invalid patch");
    const expected = new Map<J, string>();
    const baseline = b.expectedHandles;
    if (baseline !== undefined) {
      if (typeof baseline !== "object" || baseline === null || Array.isArray(baseline)) {
        throw new ValidationError("Invalid expectedHandles");
      }
      const fields = baseline as Record<string, unknown>;
      const platforms = [...changes.keys()];
      exactKeys(fields, platforms, platforms);
      for (const p of platforms) expected.set(p, parseHandle(fields[p], p));
    }
    saveJudgeSettings(u, changes, target, expected);
    return listJudgeStats(u);
  });
}
