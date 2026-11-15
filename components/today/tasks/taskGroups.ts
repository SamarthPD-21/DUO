import { groupByTrack } from "@/lib/client/group";
import type { Task, Track } from "@/lib/types";

export interface TaskGroup {
  key: string;
  label: string;
  emoji: string;
  color: string | null;
  tasks: Task[];
}

export const PRIORITY_STYLE: Record<
  number,
  { label: string; className: string }
> = {
  1: {
    label: "P1",
    className: "border-danger/40 text-[#ffb0a6]",
  },
  2: {
    label: "P2",
    className: "border-line-strong text-soft",
  },
  3: {
    label: "P3",
    className: "border-line text-faint",
  },
};

export function groupTasks(tasks: Task[], tracks: Track[]): TaskGroup[] {
  return groupByTrack(tasks, tracks, {
    untrackedLabel: "No track",
    untrackedEmoji: "🧩",
    unknownLabel: "Track",
  }).map((group) => ({
    key: group.key,
    label: group.label,
    emoji: group.emoji,
    color: group.color,
    tasks: group.items,
  }));
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.createdAt - b.createdAt;
  });
}
