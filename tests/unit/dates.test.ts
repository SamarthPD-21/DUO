import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  daysBetween,
  formatRange,
  isIsoDate,
  mondayOf,
  sayDate,
  sayDue,
  zoneClock,
} from "../../client/core/dates";

const today = "2026-12-23";

test("says dates the way people do", () => {
  assert.equal(sayDate(today, today), "today");
  assert.equal(sayDate("2026-12-24", today), "tomorrow");
  assert.equal(sayDate("2026-12-22", today), "yesterday");
  assert.equal(sayDate("2026-12-29", today), "Tuesday");
  // A week away the weekday alone would be ambiguous.
  assert.equal(sayDate("2026-12-30", today), "30 Dec");
  assert.equal(sayDate("2027-02-01", today), "1 Feb");
  assert.equal(sayDate("2027-12-23", today), "23 Dec 2027");
  assert.equal(sayDue("2026-12-22", today), "1 day late");
  assert.equal(sayDue("2026-12-20", today), "3 days late");
  assert.equal(sayDue(today, today), "due today");
});

test("counts and shifts days across months, years and leap days", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(daysBetween("2026-12-23", "2027-01-02"), 10);
  assert.equal(mondayOf("2026-12-27"), "2026-12-21");
  assert.equal(mondayOf("2026-12-21"), "2026-12-21");
  assert.equal(formatRange("2026-12-17", "2026-12-23"), "17–23 Dec");
  assert.equal(formatRange("2026-12-28", "2027-01-03"), "28 Dec–3 Jan");
});

test("rejects dates that do not exist", () => {
  for (const bad of ["2026-02-30", "2026-13-01", "2026-1-1", "", "tomorrow"])
    assert.equal(isIsoDate(bad), false);
  assert.equal(isIsoDate("2028-02-29"), true);
});

test("reads the clock in the planner's zone, not the device's", () => {
  const justAfterMidnightInIndia = Date.parse("2026-12-22T18:30:00Z");
  assert.deepEqual(zoneClock(justAfterMidnightInIndia, "Asia/Kolkata"), {
    date: "2026-12-23",
    time: "00:00",
  });
});
