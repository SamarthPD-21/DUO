import { codeforcesJson } from "../lib/server/judges/codeforces";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "../lib/server/config.mjs";
import { TZ } from "../lib/server/config";
import { todayInTz } from "../lib/server/time";
import {
  parseCodeforcesActivity,
  parseLeetCodeActivity,
  isIsoDate,
} from "../lib/server/judges/activity";
import {
  fetchOptions,
  record,
  requireOk,
  responseJson,
  type JudgeFetcher,
} from "../lib/server/judges/types";
import type { Judge, UserId } from "../lib/types";

const USERS: readonly UserId[] = ["samu", "sansu"];
const NAMES: Record<UserId, string> = { samu: "Samu", sansu: "Sansu" };
const CODEFORCES_API = "https://codeforces.com/api";
const LEETCODE_API = "https://leetcode.com/graphql";

interface Handles {
  samu: Partial<Record<Judge, string>>;
  sansu: Partial<Record<Judge, string>>;
}

interface CodeforcesResult {
  handle: string | null;
  submissions?: number;
  accepted?: number;
  error?: string;
}

interface LeetCodeResult {
  handle: string | null;
  submissions?: number;
  accepted?: number;
  error?: string;
}

interface CodeChefResult {
  handle: string | null;
  solves: number;
}

interface PersonResult {
  user: UserId;
  name: string;
  submitted: boolean;
  codeforces: CodeforcesResult;
  leetcode: LeetCodeResult;
  codechef: CodeChefResult;
}

interface IsolatedResult<T> {
  value?: T;
  error?: string;
}

class UsageError extends Error {}

function parseArguments(args: string[]): { users: UserId[]; date: string; json: boolean } {
  let json = false;
  const values: string[] = [];
  for (const arg of args) {
    if (arg === "--json") {
      json = true;
    } else if (arg.startsWith("--")) {
      throw new UsageError(`Unknown option: ${arg}`);
    } else {
      values.push(arg);
    }
  }

  if (values.length > 2) throw new UsageError("Too many arguments");
  let users: UserId[];
  if (values.length === 1 && isIsoDate(values[0])) return { users: [...USERS], date: values[0], json };
  if (values.length === 0) {
    users = [...USERS];
  } else if (values[0] === "samu" || values[0] === "sansu") {
    users = [values[0]];
  } else {
    throw new UsageError("Person must be samu or sansu");
  }
  const date = values[1] ?? todayInTz(new Date(), TZ);
  if (!isIsoDate(date)) throw new UsageError("Date must be a real date in YYYY-MM-DD format");
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  } catch {
    throw new UsageError(`Invalid DUO_TZ timezone: ${TZ}`);
  }
  return { users, date, json };
}

function readDatabase(date: string): { handles: Handles; codechef: Record<UserId, number> } {
  if (!existsSync(DB_PATH)) throw new Error(`Database does not exist: ${DB_PATH}`);
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const handles: Handles = { samu: {}, sansu: {} };
    const rows = db
      .prepare("SELECT user_id,platform,handle FROM judge_handles ORDER BY user_id,platform")
      .all();
    for (const raw of rows) {
      const row = record(raw);
      if (
        (row?.user_id === "samu" || row?.user_id === "sansu") &&
        (row.platform === "leetcode" || row.platform === "codeforces" || row.platform === "codechef") &&
        typeof row.handle === "string"
      ) {
        handles[row.user_id][row.platform] = row.handle;
      }
    }

    const solveCount = db.prepare(
      `SELECT COUNT(*) AS count FROM judge_solves WHERE user_id=? AND platform='codechef' AND problem_key
        GLOB 'delta:*' AND date=?`,
    );
    const codechef: Record<UserId, number> = { samu: 0, sansu: 0 };
    for (const user of USERS) {
      const row = record(solveCount.get(user, date));
      const count = row?.count;
      codechef[user] = typeof count === "number" ? count : 0;
    }
    return { handles, codechef };
  } finally {
    db.close();
  }
}

function briefError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Request failed";
  return message.replace(/\s+/g, " ").slice(0, 180);
}

async function codeforcesActivity(
  handle: string,
  date: string,
  fetcher: JudgeFetcher,
): Promise<{ submissions: number; accepted: number }> {
  const url = `${CODEFORCES_API}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=200`;
  const value = await codeforcesJson(url, fetcher);
  return parseCodeforcesActivity(value, date, TZ);
}

async function leetCodeActivity(
  handle: string,
  date: string,
  fetcher: JudgeFetcher,
): Promise<{ submissions: number; accepted: number }> {
  const query = `query activity($username: String!, $year: Int!, $limit: Int!) {
    matchedUser(username: $username) {
      userCalendar(year: $year) { submissionCalendar }
    }
    recentAcSubmissionList(username: $username, limit: $limit) {
      title titleSlug timestamp
    }
  }`;
  const response = await fetcher(LEETCODE_API, {
    ...fetchOptions(),
    method: "POST",
    headers: {
      "User-Agent": "DUO-planner",
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: { username: handle, year: Number(date.slice(0, 4)), limit: 20 },
    }),
  });
  requireOk(response, "LeetCode");
  return parseLeetCodeActivity(await responseJson(response, "LeetCode"), date, TZ);
}

function noResult<T>(): IsolatedResult<T> {
  return {};
}

async function isolated<T>(operation: () => Promise<T>): Promise<IsolatedResult<T>> {
  try {
    return { value: await operation() };
  } catch (error) {
    return { error: briefError(error) };
  }
}

async function checkPerson(
  user: UserId,
  date: string,
  handles: Handles,
  codechefCounts: Record<UserId, number>,
  fetcher: JudgeFetcher,
): Promise<PersonResult> {
  const codeforcesHandle = handles[user].codeforces ?? null;
  const leetcodeHandle = handles[user].leetcode ?? null;
  const codechefHandle = handles[user].codechef ?? null;
  const [codeforces, leetcode] = await Promise.all([
    codeforcesHandle
      ? isolated(() => codeforcesActivity(codeforcesHandle, date, fetcher))
      : Promise.resolve(noResult<{ submissions: number; accepted: number }>()),
    leetcodeHandle
      ? isolated(() => leetCodeActivity(leetcodeHandle, date, fetcher))
      : Promise.resolve(noResult<{ submissions: number; accepted: number }>()),
  ]);
  const cfResult: CodeforcesResult = {
    handle: codeforcesHandle,
    ...(codeforces.value ? codeforces.value : {}),
    ...(codeforces.error ? { error: codeforces.error } : {}),
  };
  const lcResult: LeetCodeResult = {
    handle: leetcodeHandle,
    ...(leetcode.value ? leetcode.value : {}),
    ...(leetcode.error ? { error: leetcode.error } : {}),
  };
  const codechef: CodeChefResult = { handle: codechefHandle, solves: codechefCounts[user] };
  const submitted =
    (cfResult.submissions ?? 0) > 0 ||
    (lcResult.submissions ?? 0) > 0 ||
    (lcResult.accepted ?? 0) > 0 ||
    codechef.solves > 0;
  return { user, name: NAMES[user], submitted, codeforces: cfResult, leetcode: lcResult, codechef };
}

function formatPerson(person: PersonResult, date: string): string[] {
  const lines = [`${person.name.padEnd(5)} ${date}  submitted: ${person.submitted ? "yes" : "no"}`];
  const cf = person.codeforces;
  if (!cf.handle) {
    lines.push("  Codeforces: no handle");
  } else if (cf.error) {
    lines.push(`  Codeforces (${cf.handle}): error: ${cf.error}`);
  } else {
    lines.push(
      `  Codeforces (${cf.handle}): ${cf.submissions ?? 0} submissions, ${cf.accepted ?? 0} accepted`,
    );
  }

  const lc = person.leetcode;
  if (!lc.handle) {
    lines.push("  LeetCode: no handle");
  } else if (lc.error) {
    lines.push(`  LeetCode (${lc.handle}): error: ${lc.error}`);
  } else {
    lines.push(
      `  LeetCode (${lc.handle}): ${lc.submissions ?? 0} submissions (UTC day), ${lc.accepted ?? 0} accepted`,
    );
  }

  const cc = person.codechef;
  if (!cc.handle) {
    lines.push(
      cc.solves > 0
        ? `  CodeChef: no handle; ${cc.solves} solves from the app's last sync`
        : "  CodeChef: no handle",
    );
  } else {
    lines.push(`  CodeChef (${cc.handle}): ${cc.solves} solves from the app's last sync`);
  }
  return lines;
}

async function run(): Promise<void> {
  let args: ReturnType<typeof parseArguments>;
  try {
    args = parseArguments(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`Usage: npm run check-dsa [samu|sansu] [YYYY-MM-DD] [--json]\n${error.message}`);
      process.exitCode = 2;
      return;
    }
    throw error;
  }

  const { handles, codechef } = readDatabase(args.date);
  const people = await Promise.all(
    args.users.map((user) => checkPerson(user, args.date, handles, codechef, fetch)),
  );
  if (args.json) {
    console.log(JSON.stringify({ date: args.date, timeZone: TZ, people }, null, 2));
  } else {
    console.log(
      "Public windows can miss older activity. Codeforces checks 200 submissions, " +
        "LeetCode checks 20 recent accepts and the UTC calendar. CodeChef uses stored estimates.",
    );
    console.log(people.flatMap((person) => formatPerson(person, args.date)).join("\n"));
  }
  process.exitCode = people.every((person) => person.submitted) ? 0 : 1;
}

run().catch((error: unknown) => {
  console.error(`check-dsa: ${briefError(error)}`);
  process.exitCode = 2;
});
