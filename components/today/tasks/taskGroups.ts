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
    className: "border-rose-400/30 bg-rose-500/10 text-rose-200",
  },
  2: {
    label: "P2",
    className: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  },
  3: {
    label: "P3",
    className: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  },
};

export function groupTasks(tasks: Task[], tracks: Track[]): TaskGroup[] {
  return groupByTrack(tasks, tracks, {
    untrackedLabel: "Loose bricks",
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
