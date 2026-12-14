import {
  array,
  finite,
  record,
  requireRecord,
  string,
} from "./types";

export interface CodeforcesActivity {
  submissions: number;
  accepted: number;
}

export interface LeetCodeActivity {
  submissions: number;
  accepted: number;
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function dateInTimeZone(timestampSeconds: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestampSeconds * 1_000));
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function parseCodeforcesActivity(
  value: unknown,
  date: string,
  timeZone: string,
): CodeforcesActivity {
  const response = requireRecord(value, "Codeforces user.status");
  if (response.status !== "OK") throw new Error("Codeforces API returned a failure status");
  if (!Array.isArray(response.result)) {
    throw new Error("Codeforces API response shape was invalid");
  }

  let submissions = 0;
  const acceptedProblems = new Set<string>();
  for (const raw of response.result) {
    const submission = record(raw);
    const timestamp = finite(submission?.creationTimeSeconds);
    if (timestamp === null || dateInTimeZone(timestamp, timeZone) !== date) continue;
    submissions++;
    if (submission?.verdict !== "OK") continue;
    const problem = record(submission.problem);
    const contestId = finite(submission.contestId) ?? finite(problem?.contestId);
    const index = string(problem?.index);
    const problemsetName = string(problem?.problemsetName);
    const name = string(problem?.name);
    if (contestId !== null && index) {
      acceptedProblems.add(`${contestId}:${index}`);
    } else if (problemsetName && index) {
      acceptedProblems.add(`${problemsetName}:${index}`);
    } else if (name) {
      acceptedProblems.add(name);
    }
  }
  return { submissions, accepted: acceptedProblems.size };
}

export function parseLeetCodeActivity(
  value: unknown,
  date: string,
  timeZone: string,
): LeetCodeActivity {
  const response = requireRecord(value, "LeetCode");
  if (array(response.errors).length > 0) {
    throw new Error("LeetCode GraphQL returned errors");
  }
  const data = record(response.data);
  const matchedUser = record(data?.matchedUser);
  if (!matchedUser) throw new Error("LeetCode profile was not found");
  const userCalendar = record(matchedUser.userCalendar);
  if (typeof userCalendar?.submissionCalendar !== "string") {
    throw new Error("LeetCode response did not contain a submission calendar");
  }

  let calendarValue: unknown;
  try {
    calendarValue = JSON.parse(userCalendar.submissionCalendar);
  } catch {
    throw new Error("LeetCode submission calendar was invalid");
  }
  const calendar = requireRecord(calendarValue, "LeetCode submission calendar");
  const utcMidnight = String(Date.parse(`${date}T00:00:00.000Z`) / 1_000);
  const rawCount = calendar[utcMidnight];
  const submissions = rawCount === undefined ? 0 : finite(rawCount);
  if (submissions === null || !Number.isInteger(submissions) || submissions < 0) {
    throw new Error("LeetCode submission count was invalid");
  }

  let accepted = 0;
  for (const raw of array(data?.recentAcSubmissionList)) {
    const submission = record(raw);
    const timestamp = finite(submission?.timestamp);
    if (timestamp !== null && dateInTimeZone(timestamp, timeZone) === date) accepted++;
  }
  return { submissions, accepted };
}
