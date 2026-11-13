import test from "node:test";
import assert from "node:assert/strict";
import { daysBetween, shiftDate, todayInTz } from "@/lib/server/time";

test("calendar helpers stay on ISO dates across month and year boundaries", () => {
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDate("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(todayInTz(new Date("2026-01-01T20:00:00Z"), "Asia/Kolkata"), "2026-01-02");
});
