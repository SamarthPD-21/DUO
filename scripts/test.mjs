import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";

// Each suite gets its own process, so its database, clock and environment stay its own. That also makes
// them safe to run side by side. Name suites to run only those: npm test -- judges planner
const chosen = process.argv.slice(2);
const suites = readdirSync("tests/unit")
  .filter((file) => file.endsWith(".test.ts"))
  .filter((file) => chosen.length === 0 || chosen.includes(file.replace(".test.ts", "")));
if (suites.length === 0) throw new Error("No matching suites in tests/unit");

function runSuite(file) {
  return new Promise((resolve, reject) => {
    const args = ["--import", "./scripts/ts-resolver.mjs", "--test", "--test-isolation=none"];
    const child = spawn(process.execPath, [...args, `tests/unit/${file}`]);
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    child.on("close", (status) => {
      console.log(`${status === 0 ? "ok  " : "FAIL"} ${file}`);
      if (status !== 0) {
        console.log(output);
        process.exitCode = 1;
      }
      resolve();
    });
  });
}

const queue = [...suites];
async function worker() {
  for (let file = queue.shift(); file; file = queue.shift()) await runSuite(file);
}
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
