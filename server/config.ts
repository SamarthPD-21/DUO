export { DATA_DIR, DB_PATH } from "./config.mjs";

export const SESSION_DAYS = 30;
export const COOKIE_NAME = "duo_session";

/** The planner's timezone decides what "today" is, whoever is looking and from wherever. */
export const timeZone = () => process.env.DUO_TZ || "Asia/Kolkata";
