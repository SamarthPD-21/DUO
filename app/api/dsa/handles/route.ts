import type { Judge } from "@/lib/types";
import { body, requireUser, route } from "@/lib/server/http";
import { setJudgeHandles } from "@/lib/server/repos/judges";
import { text, ValidationError } from "@/lib/server/validate";

const platforms: readonly Judge[] = ["leetcode", "codeforces", "codechef"];

export async function PUT(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const handles: Partial<Record<Judge, string>> = {};
    for (const platform of platforms) {
      const value = input[platform];
      if (value === undefined) continue;
      const handle = text(value, platform, 40, false);
      if (handle && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(handle)) {
        throw new ValidationError(`Invalid ${platform} handle`);
      }
      handles[platform] = handle;
    }
    if (Object.keys(input).some((key) => !platforms.some((platform) => platform === key))) {
      throw new ValidationError("Invalid handle");
    }
    return setJudgeHandles(user, handles);
  });
}
