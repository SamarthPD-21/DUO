import { create } from "@/server/http/handlers";
import { createBlock } from "@/server/week/blocks";
import { BLOCK_FIELDS } from "@/server/week/fields";

export const POST = create(BLOCK_FIELDS, ({ user }, input) => createBlock(user, input));
