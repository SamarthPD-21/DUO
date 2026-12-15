import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys } from "@/lib/server/validate";
import { setHandles, listJudgeStats } from "@/lib/server/repos/judges";
import type { J } from "@/lib/types";
export async function PUT(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["leetcode", "codeforces", "codechef"]);
    const changes = new Map<J, string>();
    for (const p of ["leetcode", "codeforces", "codechef"] as J[]) {
      if (b[p] !== undefined) {
        if (typeof b[p] !== "string") throw new Error("invalid");
        if (b[p] !== "" && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(b[p] as string))
          throw new Error("invalid");
        changes.set(p, b[p] as string);
      }
    }
    setHandles(u, changes);
    return listJudgeStats(u);
  });
}
