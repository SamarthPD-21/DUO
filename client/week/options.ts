import type { BlockInput, ClassInput, GoalInput } from "@/shared/types";
import { WEEKDAYS } from "./weekAgenda";

export const WHO: [ClassInput["who"], string][] = [
  ["both", "Both"],
  ["samu", "Samu"],
  ["sansu", "Sansu"],
];

export const BLOCK_KINDS: [BlockInput["kind"], string][] = [
  ["focus", "Focus"],
  ["dsa", "Practice"],
  ["class", "Class"],
  ["other", "Other"],
];

export const GOAL_STATUSES: [GoalInput["status"], string][] = [
  ["active", "Active"],
  ["done", "Done"],
];

export const WEEKDAY_OPTIONS = WEEKDAYS.map((name, index) => [index + 1, name] as const);
