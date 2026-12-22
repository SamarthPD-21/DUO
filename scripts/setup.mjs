import { existsSync } from "node:fs";
import { DB_PATH, LEGACY_DB_PATH, DATA_DIR } from "../server/config.mjs";
import { createPlanner } from "../server/db/open.ts";
import { existing, snapshot, credential, replace } from "./admin.mjs";
import { ask } from "./password-prompt.mjs";
const confirmed =
  process.argv[2] === "--replace-credentials" || process.env.DUO_CONFIRM_REPLACE_CREDENTIALS === "YES";
const present = existsSync(DB_PATH);
if (present && !confirmed) throw new Error("Use --replace-credentials to confirm replacement");
if (!present && (existsSync(LEGACY_DB_PATH) || existsSync(DATA_DIR + "/auth.json")))
  throw new Error("This data folder holds an older DUO database. Move it elsewhere to start a new planner.");
const db = present ? existing() : null;
try {
  const before = db ? snapshot(db) : null;
  const a = process.env.DUO_SAMU_PASSWORD ?? (await ask("Samu"));
  const b = process.env.DUO_SANSU_PASSWORD ?? (await ask("Sansu"));
  if (a === b) throw new Error("Passwords must be distinct");
  const records = { samu: await credential(a), sansu: await credential(b) };
  if (db) replace(db, before, records);
  else createPlanner(DB_PATH, records);
  console.log("Setup complete");
} finally {
  db?.close();
}
