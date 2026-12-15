import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text, plainText, boolean } from "@/lib/server/validate";
import { listNotes, createNote } from "@/lib/server/repos/notes";
export async function GET(request: Request) {
  return route(async () => {
    await requireUser(request);
    return listNotes();
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["title", "body", "pinned"], ["title", "body", "pinned"]);
    return json(
      createNote(u, {
        title: text(b.title, "title", 120),
        body: plainText(b.body, "body", 20000),
        pinned: boolean(b.pinned, "pinned"),
      }),
      201,
    );
  });
}
