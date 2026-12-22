import type { WorkCount, WorkDay } from "@/shared/types";

export type Metric = keyof WorkCount;
export const PEOPLE = [
  { id: "samu" as const, name: "Samu", shape: "rounded-sm bg-pine" },
  { id: "sansu" as const, name: "Sansu", shape: "rounded-full bg-clay" },
];
export const METRICS: { id: Metric; label: string; unit: string; verb: string }[] = [
  { id: "tasks", label: "Tasks done", unit: "task", verb: "finished tasks" },
  { id: "focusMinutes", label: "Focus minutes", unit: "focus minute", verb: "focused" },
  { id: "solved", label: "Solved", unit: "problem", verb: "solved problems" },
];

export function axisStep(peak: number) {
  const minimum = Math.max(1, peak / 3);
  const magnitude = 10 ** Math.floor(Math.log10(minimum));
  const factor = [1, 2, 5, 10].find((value) => value * magnitude >= minimum) ?? 10;
  return factor * magnitude;
}

export function valuesFor(work: WorkDay[], metric: Metric) {
  return work.map(({ members }) => PEOPLE.map(({ id }) => members[id][metric]));
}

export function togetherTotal(values: number[][]) {
  return values.reduce((sum, day) => sum + day[0] + day[1], 0);
}

export function personTotals(values: number[][]) {
  return PEOPLE.map((_, index) => values.reduce((sum, day) => sum + day[index], 0));
}

export function personalBest(values: number[][], person: number) {
  const prior = values.slice(0, -1).map((day) => day[person]);
  if (prior.length === 0 || Math.max(...prior) <= 0) return null;
  return Math.max(...prior);
}

export function jointRun(values: number[][]) {
  const last = values.length - 1;
  if (last < 0) return 0;
  const anchor = values[last][0] > 0 && values[last][1] > 0 ? last : last - 1;
  if (anchor < 0 || !(values[anchor][0] > 0 && values[anchor][1] > 0)) return 0;
  let count = 0;
  for (let i = anchor; i >= 0; i--) {
    if (values[i][0] > 0 && values[i][1] > 0) count++;
    else break;
  }
  return count;
}

export function weekMessage(metric: Metric, values: number[][]) {
  const meta = METRICS.find((item) => item.id === metric) ?? METRICS[0];
  const total = togetherTotal(values);
  const run = jointRun(values);
  const today = values[values.length - 1] ?? [0, 0];
  const bothToday = today[0] > 0 && today[1] > 0;
  const jointDays = values.filter((day) => day[0] > 0 && day[1] > 0).length;

  if (run >= 2) {
    if (run === 7) return `You both ${meta.verb} all seven days.`;
    return `You both ${meta.verb} ${run} days running.`;
  }
  if (bothToday) {
    if (metric === "solved") return "You both made time for practice today.";
    return `You both ${meta.verb} today.`;
  }
  if (jointDays > 0) {
    const dayWord = jointDays === 1 ? "day" : "days";
    return `You both ${meta.verb} on ${jointDays} of the last 7 ${dayWord}.`;
  }
  if (total > 0) {
    if (metric === "focusMinutes") return `Those ${total} ${total === 1 ? "minute" : "minutes"} count.`;
    if (metric === "tasks") return total === 1 ? "Every task counts." : "Every task counts.";
    return total === 1 ? "Every solve counts." : "Every solve counts.";
  }
  return "There’s room for a fresh start.";
}

export function totalLine(metric: Metric, values: number[][]) {
  const meta = METRICS.find((item) => item.id === metric) ?? METRICS[0];
  const total = togetherTotal(values);
  const unit = total === 1 ? meta.unit : `${meta.unit}s`;
  if (metric === "focusMinutes") return `${total} focus ${total === 1 ? "minute" : "minutes"} together`;
  return `${total} ${unit} done together`;
}

export function pairsKey(metric: Metric, values: number[][]) {
  return values.map((day) => `${day[0]}-${day[1]}`).join("|") + `|${metric}`;
}
