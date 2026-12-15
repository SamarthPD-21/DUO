import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
// Separate processes keep database connections and clocks local to each suite.
// Inherited output avoids the test runner's subprocess IPC on restricted hosts.
const suites = readdirSync("tests/unit")
  .filter((file) => file.endsWith(".test.ts"))
  .sort();
if (!suites.length) throw new Error("No backend suites found");
for (const file of suites) {
  const result = spawnSync(
    process.execPath,
    ["--import", "./scripts/ts-resolver.mjs", "--test", "--test-isolation=none", "tests/unit/" + file],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}
