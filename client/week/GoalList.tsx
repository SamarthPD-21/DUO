"use client";

import type { Goal, UserId } from "@/shared/types";

type TrackRef = { id: number; userId: string; name: string };

export function GoalList({
  goals,
  meId,
  tracks,
  nameOf,
  onOpen,
}: {
  goals: Goal[];
  meId: UserId;
  tracks: TrackRef[];
  nameOf: (id: UserId) => string;
  onOpen: (g: Goal) => void;
}) {
  const mine = goals.filter((g) => g.userId === meId);
  const theirs = goals.filter((g) => g.userId !== meId);
  const partner = theirs[0]?.userId ?? (meId === "samu" ? "sansu" : "samu");
  return (
    <div className="space-y-4">
      <GoalGroup title="Your goals" goals={mine} tracks={tracks} onOpen={onOpen} empty="No goals yet." />
      <GoalGroup
        title={`${nameOf(partner)}'s goals`}
        goals={theirs}
        tracks={tracks}
        onOpen={onOpen}
        empty="No goals yet."
      />
    </div>
  );
}

function trackName(g: Goal, tracks: TrackRef[]) {
  if (!g.trackId) return "No track";
  return tracks.find((t) => t.id === g.trackId && t.userId === g.userId)?.name ?? "Track";
}

function GoalGroup({
  title,
  goals,
  tracks,
  onOpen,
  empty,
}: {
  title: string;
  goals: Goal[];
  tracks: TrackRef[];
  onOpen: (g: Goal) => void;
  empty: string;
}) {
  const byTrack = new Map<string, Goal[]>();
  for (const g of goals) {
    const track = trackName(g, tracks);
    const list = byTrack.get(track) ?? [];
    list.push(g);
    byTrack.set(track, list);
  }
  const groups = [...byTrack.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <div className="space-y-2">
      <p className="meta font-semibold">{title}</p>
      {goals.length === 0 ? (
        <p className="meta">{empty}</p>
      ) : (
        groups.map(([track, items]) => (
          <div key={track} className="space-y-1">
            <p className="text-[0.8125rem] text-graphite">{track}</p>
            <ul className="space-y-2">
              {[...items]
                .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || a.id - b.id)
                .map((g) => (
                  <GoalRow key={g.id} goal={g} onOpen={() => onOpen(g)} />
                ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

function GoalRow({ goal: g, onOpen }: { goal: Goal; onOpen: () => void }) {
  const done = g.milestones.filter((m) => m.done).length;
  return (
    <li className="border-b border-rule pb-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.9375rem] text-ink break-words">{g.title}</p>
          <p className="meta">
            {g.status}
            {g.targetDate ? ` · ${g.targetDate}` : ""}
            {g.milestones.length ? ` · ${done}/${g.milestones.length} milestones` : ""}
          </p>
        </div>
        <button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={onOpen}>
          Open
        </button>
      </div>
    </li>
  );
}
