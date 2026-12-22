import { id, int, nullable, optionalText, pastDate, uuid } from "@/server/http/fields";
import { create, json } from "@/server/http/handlers";
import { createFocus } from "@/server/today/focus";

const FIELDS = {
  date: pastDate,
  trackId: nullable(id),
  taskId: nullable(id),
  minutes: int(1, 1440),
  note: optionalText(1000),
  requestId: uuid,
};

export const POST = create(FIELDS, ({ user }, input) => {
  const { focus, isNew } = createFocus(user, input);
  return json(focus, isNew ? 201 : 200);
});
