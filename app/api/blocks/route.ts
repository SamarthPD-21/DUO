import type { TimeBlockInput } from "@/lib/types";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { createBlock } from "@/lib/server/repos/blocks";
import { classTimes, date, nullableId, oneOf, text } from "@/lib/server/validate";

export async function POST(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const { start, end } = classTimes(input.start, input.end);
    const blockInput: TimeBlockInput = {
      date: date(input.date),
      start,
      end,
      title: text(input.title, "title", 80),
      trackId: nullableId(input.trackId, "trackId"),
      kind: oneOf(input.kind, "kind", ["focus", "dsa", "class", "other"] as const),
    };
    const block = createBlock(user, blockInput);
    if (!block) throw new HttpError(404, "not found");
    return block;
  });
}
