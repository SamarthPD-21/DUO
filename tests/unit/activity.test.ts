import test from "node:test";
import assert from "node:assert/strict";
import {
  dateInTimeZone,
  isIsoDate,
  parseCodeforcesActivity,
  parseLeetCodeActivity,
} from "@/lib/server/judges/activity";

test("activity dates validate strictly and bucket timestamps in the requested timezone", () => {
  assert.equal(isIsoDate("2026-12-15"), true);
  assert.equal(isIsoDate("2026-02-29"), false);
  assert.equal(isIsoDate("2026-2-15"), false);
  assert.equal(
    dateInTimeZone(Date.parse("2026-12-14T19:00:00Z") / 1_000, "Asia/Kolkata"),
    "2026-12-15",
  );
});

test("Codeforces counts all daily submissions and distinct accepted problems", () => {
  const response = {
    status: "OK",
    result: [
      {
        creationTimeSeconds: Date.parse("2026-12-14T19:00:00Z") / 1_000,
        verdict: "OK",
        contestId: 2100,
        problem: { index: "A", name: "First" },
      },
      {
        creationTimeSeconds: Date.parse("2026-12-14T20:00:00Z") / 1_000,
        verdict: "WRONG_ANSWER",
        contestId: 2100,
        problem: { index: "B", name: "Second" },
      },
      {
        creationTimeSeconds: Date.parse("2026-12-14T21:00:00Z") / 1_000,
        verdict: "OK",
        contestId: 2100,
        problem: { index: "A", name: "First" },
      },
      {
        creationTimeSeconds: Date.parse("2026-12-14T18:29:59Z") / 1_000,
        verdict: "OK",
        contestId: 2100,
        problem: { index: "C", name: "Previous local day" },
      },
    ],
  };
  assert.deepEqual(
    parseCodeforcesActivity(response, "2026-12-15", "Asia/Kolkata"),
    { submissions: 3, accepted: 1 },
  );
  assert.throws(
    () => parseCodeforcesActivity({ status: "FAILED", result: [] }, "2026-12-15", "UTC"),
    /failure status/,
  );
});

test("LeetCode uses UTC calendar keys and DUO timezone for recent accepted submissions", () => {
  const response = {
    data: {
      matchedUser: {
        userCalendar: {
          submissionCalendar: JSON.stringify({
            [Date.parse("2026-12-15T00:00:00Z") / 1_000]: 4,
          }),
        },
      },
      recentAcSubmissionList: [
        { timestamp: Date.parse("2026-12-14T19:00:00Z") / 1_000 },
        { timestamp: Date.parse("2026-12-14T18:29:59Z") / 1_000 },
      ],
    },
  };
  assert.deepEqual(
    parseLeetCodeActivity(response, "2026-12-15", "Asia/Kolkata"),
    { submissions: 4, accepted: 1 },
  );
  assert.throws(
    () => parseLeetCodeActivity({ data: { matchedUser: null } }, "2026-12-15", "UTC"),
    /profile was not found/,
  );
});
