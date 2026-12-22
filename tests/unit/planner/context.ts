// Shared setup for the planner suite: a fixed clock, three signed-in sessions and sample inputs.
import { a, b, call, login, setup } from "../harness";
setup();
export const now = Date.parse("2026-12-15T06:00Z");
Date.now = () => now;
export const today = "2026-12-15",
  future = "2026-12-17",
  later = "2026-12-18";
export const first = await login(a),
  second = await login(b),
  device = await login(a);
const { getDb } = await import("../../../server/db/index");
export const db = getDb();
export const post = (name: string, input: unknown, status = 201) => call(name, "POST", first, input, status);
export const patch = (name: string, input: unknown, status = 200) =>
  call(name, "PATCH", first, input, status);
export const get = (name: string, cookie = first) => call(name, "GET", cookie);
export const task = {
  date: today,
  title: "work",
  estMinutes: 25,
  priority: 2,
  trackId: null,
  pinned: true,
};
export const block = {
  date: future,
  title: "read",
  start: "09:00",
  end: "10:00",
  trackId: null,
  kind: "focus",
};
export const problem = {
  platform: "other",
  title: "Practice",
  url: "",
  topics: [],
  notes: "private log",
  difficulty: "unknown",
  solvedOn: today,
};
export const slot = {
  title: "Chemistry",
  weekday: 4,
  start: "09:00",
  end: "10:00",
  location: "Lab",
  who: "both",
  note: "",
};
