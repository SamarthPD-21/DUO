import type { Track } from "@/lib/types";

export interface TrackGroup<T> {
  key: string;
  label: string;
  emoji: string;
  color: string | null;
  items: T[];
}

interface GroupOptions {
  untrackedLabel: string;
  untrackedEmoji?: string;
  unknownLabel?: string;
  unknownEmoji?: string;
}

export function groupByTrack<T extends { trackId: number | null }>(
  items: T[],
  tracks: Track[],
  options: GroupOptions,
): TrackGroup<T>[] {
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const buckets = new Map<number | null, T[]>();

  for (const item of items) {
    const list = buckets.get(item.trackId) ?? [];
    list.push(item);
    buckets.set(item.trackId, list);
  }

  const groups: TrackGroup<T>[] = [];

  for (const track of [...tracks].sort((a, b) => a.sort - b.sort)) {
    const list = buckets.get(track.id);
    if (list?.length) {
      groups.push({
        key: `track-${track.id}`,
        label: track.name,
        emoji: track.emoji,
        color: track.color,
        items: list,
      });
    }
  }

  for (const [trackId, list] of buckets) {
    if (trackId !== null && !byId.has(trackId)) {
      groups.push({
        key: `track-${trackId}`,
        label: options.unknownLabel ?? "Other",
        emoji: options.unknownEmoji ?? "🎯",
        color: null,
        items: list,
      });
    }
  }

  const untracked = buckets.get(null);
  if (untracked?.length) {
    groups.push({
      key: "untracked",
      label: options.untrackedLabel,
      emoji: options.untrackedEmoji ?? "🧩",
      color: null,
      items: untracked,
    });
  }

  return groups;
}
