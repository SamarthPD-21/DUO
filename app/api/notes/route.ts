import { create, read } from "@/server/http/handlers";
import { NOTE_FIELDS } from "@/server/week/fields";
import { createNote, listNotes } from "@/server/week/notes";

export const GET = read(() => listNotes());
export const POST = create(NOTE_FIELDS, ({ user }, input) => createNote(user, input));
