import { body, requireUser, route } from "@/lib/server/http";
import { boolean, plainText, text } from "@/lib/server/validate";
import { createNote, listNotes } from "@/lib/server/repos/notes";

export async function GET() {
  return route(async () => {
    await requireUser();
    return listNotes();
  });
}

export async function POST(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    return createNote(
      user,
      text(input.title, "title", 120),
      plainText(input.body, "body", 20000),
      input.pinned === undefined ? false : boolean(input.pinned, "pinned"),
    );
  });
}
