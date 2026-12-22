import { invalid } from "@/server/errors";
import { id as version, idParam } from "@/server/http/fields";
import { remove, update } from "@/server/http/handlers";
import { NOTE_FIELDS } from "@/server/week/fields";
import { deleteNote, updateNote } from "@/server/week/notes";

export const PATCH = update({ ...NOTE_FIELDS, version }, ({ user, id }, { version, ...changes }) => {
  if (version === undefined) throw invalid("version");
  if (Object.keys(changes).length === 0) throw invalid("patch");
  return updateNote(user, id, version, changes);
});
export const DELETE = remove(
  ({ id, query }) => deleteNote(id, idParam(query.get("version"), "version")),
  ["version"],
);
