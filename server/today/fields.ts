import { boolean, date, int, nullable, id, oneOf, text } from "@/server/http/fields";

export const TASK_FIELDS = {
  date,
  title: text(200),
  trackId: nullable(id),
  estMinutes: int(1, 1440),
  priority: oneOf(1, 2, 3),
  pinned: boolean,
};
