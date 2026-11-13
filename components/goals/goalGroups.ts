import { groupByTrack } from "@/lib/client/group";
import type { Goal, Track } from "@/lib/types";

export interface GoalGroup {
  key: string;
  label: string;
  emoji: string;
  color: string | null;
  goals: Goal[];
}

export function groupGoals(
  goals: Goal[],
  tracks: Track[],
  flatLabel: string,
): GoalGroup[] {
  if (tracks.length === 0) {
    return goals.length
      ? [{ key: "flat", label: flatLabel, emoji: "🎯", color: null, goals }]
      : [];
  }

  return groupByTrack(goals, tracks, {
    untrackedLabel: flatLabel,
    untrackedEmoji: "🧩",
    unknownLabel: "Other goals",
  }).map((group) => ({
    key: group.key,
    label: group.label,
    emoji: group.emoji,
    color: group.color,
    goals: group.items,
  }));
}
