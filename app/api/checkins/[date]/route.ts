import { decimal, int, pastDate, prose } from "@/server/http/fields";
import { action, patch } from "@/server/http/handlers";
import { patchCheckin, saveCheckin } from "@/server/today/checkins";

// Reflections are kept exactly as written.
const FIELDS = {
  energy: int(1, 5),
  mood: int(1, 5),
  hours: decimal(0, 24),
  wins: prose(2000),
  blockers: prose(2000),
  tomorrow: prose(2000),
};

export const PUT = action(FIELDS, ({ user, params }, checkin) =>
  saveCheckin(user, pastDate(params.date, "date"), checkin),
);

/** Saves only the fields sent. */
export const PATCH = patch(FIELDS, ({ user, params }, changes) =>
  patchCheckin(user, pastDate(params.date, "date"), changes),
);
