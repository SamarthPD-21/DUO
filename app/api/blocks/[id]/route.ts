import { boolean } from "@/server/http/fields";
import { remove, update } from "@/server/http/handlers";
import { deleteBlock, updateBlock } from "@/server/week/blocks";
import { BLOCK_FIELDS } from "@/server/week/fields";

export const PATCH = update({ ...BLOCK_FIELDS, done: boolean }, ({ user, id }, patch) =>
  updateBlock(user, id, patch),
);
export const DELETE = remove(({ user, id }) => deleteBlock(user, id));
