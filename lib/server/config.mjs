import { join } from "node:path";

export const DATA_DIR = process.env.DUO_DATA_DIR || join(process.cwd(), "data");
export const DB_PATH = join(DATA_DIR, "planner.db");
export const LEGACY_DB_PATH = join(DATA_DIR, "duo.db");
