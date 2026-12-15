import type { Day } from "../types";
import { populatedDay } from "./populated";
export const staleDay: Day = { ...populatedDay, me: { ...populatedDay.me, now: 1765769000000 } };
