import { timeZone } from "../server/config";
import { parseArguments, UsageError } from "./dsa-check/args";
import { readDatabase } from "./dsa-check/database";
import { formatPerson } from "./dsa-check/format";
import { briefError, checkPerson } from "./dsa-check/person";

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
    console.log(JSON.stringify({ date: args.date, timeZone: timeZone(), people }, null, 2));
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
