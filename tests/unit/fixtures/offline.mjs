import { readFileSync } from "node:fs";
const load = (name) => new Response(readFileSync(new URL(name, import.meta.url)));
globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.includes("user.status")) return load("codeforces-user-status.json");
  if (url.includes("contest.list")) return load("codeforces-contests.json");
  if (url.includes("/list/contests")) return load("codechef-contests.json");
  if (url.includes("leetcode.com")) {
    if (process.argv[1].endsWith("check-dsa.ts"))
      return Response.json({
        data: {
          matchedUser: { userCalendar: { submissionCalendar: '{"1609459200":4}' } },
          recentAcSubmissionList: [{ timestamp: 1609459200 }],
        },
      });
    return load("leetcode-contests.json");
  }
  if (url.includes("/users/")) return load("codechef-profile.html");
  throw new Error("Unexpected request");
};
