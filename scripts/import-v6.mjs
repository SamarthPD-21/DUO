import { importV6 } from "../lib/server/db/import-v6.ts";
import { ask } from "./password-prompt.mjs";
process.umask(0o077);
try {
  const result = await importV6({ prompt: ask });
  console.log("Imported v6. Backup: " + result.backup);
  console.log(JSON.stringify({ counts: result.counts, perUser: result.perUser }));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Import failed");
  process.exitCode = 1;
}
