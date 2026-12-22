import { text } from "@/server/http/fields";
import { remove, update } from "@/server/http/handlers";
import { deleteTrack, renameTrack } from "@/server/today/tracks";

export const PATCH = update({ name: text(80) }, ({ user, id }, { name }) => renameTrack(user, id, name!));
export const DELETE = remove(({ user, id }) => deleteTrack(user, id));
