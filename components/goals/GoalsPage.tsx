"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { formatShortDate } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks";
import {
  MEMBERS,
  TEAM_COLOR,
  cn,
  hexToRgba,
} from "@/lib/client/theme";
import type { Goal, Me, Track } from "@/lib/types";
import { CelebrationLayer, useCelebration } from "@/components/Celebration";
import {
  CheckIcon,
  PencilIcon,
  PlusIcon,
  SparklesIcon,
  TargetIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  Ring,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";

interface GoalGroup {
  key: string;
  label: string;
  emoji: string;
  color: string | null;
  goals: Goal[];
}

function groupGoals(goals: Goal[], tracks: Track[], flatLabel: string): GoalGroup[] {
  if (tracks.length === 0) {
    return goals.length
      ? [{ key: "flat", label: flatLabel, emoji: "🎯", color: null, goals }]
      : [];
  }

  const byId = new Map(tracks.map((track) => [track.id, track]));
  const buckets = new Map<number | null, Goal[]>();
  for (const goal of goals) {
    const list = buckets.get(goal.trackId) ?? [];
    list.push(goal);
    buckets.set(goal.trackId, list);
  }

  const groups: GoalGroup[] = [];
  const ordered = [...tracks].sort((a, b) => a.sort - b.sort);

  for (const track of ordered) {
    const list = buckets.get(track.id);
    if (list?.length) {
      groups.push({
        key: `track-${track.id}`,
        label: track.name,
        emoji: track.emoji,
        color: track.color,
        goals: list,
      });
    }
  }

  for (const [trackId, list] of buckets) {
    if (trackId !== null && !byId.has(trackId)) {
      groups.push({
        key: `track-${trackId}`,
        label: "Other goals",
        emoji: "🎯",
        color: null,
        goals: list,
      });
    }
  }

  const untracked = buckets.get(null);
  if (untracked?.length) {
    groups.push({
      key: "untracked",
      label: "Loose aims",
      emoji: "🧩",
      color: null,
      goals: untracked,
    });
  }

  return groups;
}

function GoalCard({
  goal,
  tracks,
  accent,
  readOnly,
  onChanged,
  celebrate,
}: {
  goal: Goal;
  tracks: Track[];
  accent: string;
  readOnly: boolean;
  onChanged: () => void;
  celebrate: (message?: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(goal.title);
  const [editDescription, setEditDescription] = useState(goal.description);
  const [editTrackId, setEditTrackId] = useState(
    goal.trackId ? String(goal.trackId) : "",
  );
  const [editTarget, setEditTarget] = useState(goal.targetDate ?? "");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDone = goal.status === "done";
  const doneMilestones = goal.milestones.filter((item) => item.done).length;

  function startEditing() {
    setEditTitle(goal.title);
    setEditDescription(goal.description);
    setEditTrackId(goal.trackId ? String(goal.trackId) : "");
    setEditTarget(goal.targetDate ?? "");
    setError(null);
    setEditing(true);
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTitle.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateGoal(goal.id, {
        title: editTitle.trim(),
        description: editDescription,
        trackId: editTrackId ? Number(editTrackId) : null,
        targetDate: editTarget || null,
      });
      setEditing(false);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function addMilestone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = milestoneTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.createMilestone(goal.id, title);
      setMilestoneTitle("");
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleMilestone(milestoneId: number, done: boolean) {
    setError(null);
    try {
      await api.updateMilestone(milestoneId, { done });
      if (done) celebrate();
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function deleteMilestone(milestoneId: number) {
    setError(null);
    try {
      await api.deleteMilestone(milestoneId);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function markDone() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateGoal(goal.id, { status: "done" });
      celebrate("Goal complete. That is a whole chapter, not a checkbox.");
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function removeGoal() {
    if (busy) return;
    if (!window.confirm(`Delete "${goal.title}"? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteGoal(goal.id);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={cn(
        "glass relative flex flex-col p-5",
        isDone && "border-emerald-400/25 bg-emerald-500/[0.03]",
      )}
      style={isDone ? undefined : { borderColor: hexToRgba(accent, 0.2) }}
    >
      {editing ? (
        <form onSubmit={saveEdit} className="space-y-3">
          <div>
            <label htmlFor={`goal-title-${goal.id}`} className="field-label">
              Goal title
            </label>
            <input
              id={`goal-title-${goal.id}`}
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
              className="field"
              maxLength={160}
            />
          </div>
          <div>
            <label htmlFor={`goal-desc-${goal.id}`} className="field-label">
              Why it matters
            </label>
            <textarea
              id={`goal-desc-${goal.id}`}
              rows={2}
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              className="field resize-y"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`goal-track-${goal.id}`} className="field-label">
                Track
              </label>
              <select
                id={`goal-track-${goal.id}`}
                value={editTrackId}
                onChange={(event) => setEditTrackId(event.target.value)}
                className="field"
              >
                <option value="">No track</option>
                {tracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.emoji} {track.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`goal-date-${goal.id}`} className="field-label">
                Target date
              </label>
              <input
                id={`goal-date-${goal.id}`}
                type="date"
                value={editTarget}
                onChange={(event) => setEditTarget(event.target.value)}
                className="field"
              />
            </div>
          </div>
          {error ? <ErrorNote message={error} /> : null}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1" disabled={busy}>
              Save changes
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setEditing(false)}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <Ring
              progress={goal.progress}
              size={54}
              stroke={5}
              color={isDone ? "#34d399" : accent}
              label={`${goal.title}: ${goal.progress}% complete`}
            >
              <span className="font-display text-[0.7rem] font-bold tabular-nums text-white">
                {goal.progress}%
              </span>
            </Ring>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="font-display text-base font-semibold leading-snug text-white">
                  {goal.title}
                </h3>
                {isDone ? (
                  <span className="badge border border-emerald-400/30 bg-emerald-500/10 text-emerald-200">
                    done
                  </span>
                ) : null}
              </div>
              {goal.description ? (
                <p className="mt-1 line-clamp-2 text-xs text-muted">
                  {goal.description}
                </p>
              ) : null}
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.68rem] text-white/35">
                <span className="tabular-nums">
                  {doneMilestones}/{goal.milestones.length} milestones
                </span>
                {goal.targetDate ? (
                  <span>· target {formatShortDate(goal.targetDate)}</span>
                ) : null}
              </p>
            </div>

            {!readOnly ? (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="btn-icon size-8"
                  aria-label={`Edit ${goal.title}`}
                  onClick={startEditing}
                >
                  <PencilIcon size={14} />
                </button>
                <button
                  type="button"
                  className="btn-icon size-8 hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300"
                  aria-label={`Delete ${goal.title}`}
                  onClick={() => void removeGoal()}
                  disabled={busy}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            ) : null}
          </div>

          <div className="mt-4">
            <p className="eyebrow">Milestones</p>
            {goal.milestones.length === 0 ? (
              <p className="mt-2 text-xs text-white/30">
                No milestones yet. Break it into bricks.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {[...goal.milestones]
                  .sort((a, b) => a.sort - b.sort)
                  .map((milestone) => (
                    <li
                      key={milestone.id}
                      className="group flex items-center gap-2 rounded-lg px-1 py-1 transition hover:bg-white/[0.03]"
                    >
                      <input
                        id={`milestone-${milestone.id}`}
                        type="checkbox"
                        checked={milestone.done}
                        disabled={readOnly}
                        onChange={(event) =>
                          void toggleMilestone(
                            milestone.id,
                            event.target.checked,
                          )
                        }
                        className="size-4 shrink-0 cursor-pointer rounded accent-emerald-400 disabled:cursor-default"
                      />
                      <label
                        htmlFor={`milestone-${milestone.id}`}
                        className={cn(
                          "min-w-0 flex-1 text-xs",
                          milestone.done
                            ? "text-white/35 line-through"
                            : "cursor-pointer text-soft",
                        )}
                      >
                        {milestone.title}
                      </label>
                      {!readOnly ? (
                        <button
                          type="button"
                          className="grid size-6 shrink-0 place-items-center rounded text-white/20 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-300 focus-visible:opacity-100 group-hover:opacity-100"
                          aria-label={`Delete milestone ${milestone.title}`}
                          onClick={() => void deleteMilestone(milestone.id)}
                        >
                          <XIcon size={12} />
                        </button>
                      ) : null}
                    </li>
                  ))}
              </ul>
            )}

            {!readOnly ? (
              <form onSubmit={addMilestone} className="mt-2 flex gap-2">
                <input
                  value={milestoneTitle}
                  onChange={(event) => setMilestoneTitle(event.target.value)}
                  placeholder="Add a milestone…"
                  aria-label={`Add milestone to ${goal.title}`}
                  maxLength={160}
                  className="field flex-1 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                  disabled={busy || milestoneTitle.trim().length === 0}
                >
                  <PlusIcon size={13} />
                  Add
                </button>
              </form>
            ) : null}
          </div>

          {error ? (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          ) : null}

          {!readOnly && !isDone ? (
            <div className="mt-4 flex justify-end border-t border-white/[0.06] pt-3">
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => void markDone()}
                disabled={busy}
              >
                <CheckIcon size={13} />
                Mark goal done
              </button>
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}

export default function GoalsPage() {
  const [view, setView] = useState<"mine" | "partner">("mine");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [trackId, setTrackId] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { celebrate, burst, toast } = useCelebration();

  const me = useApi<Me>("me", () => api.getMe());
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());
  const goals = useApi<Goal[]>(`goals:${view}`, () =>
    api.getGoals(view === "partner" ? "partner" : undefined),
  );

  const trackList = tracks.data ?? [];
  const partnerName = me.data?.partner.nickname ?? "Partner";
  const accent =
    view === "mine"
      ? me.data
        ? MEMBERS[me.data.id].accent
        : TEAM_COLOR
      : me.data
        ? MEMBERS[me.data.partner.id].accent
        : MEMBERS.sansu.accent;

  const groups =
    view === "mine"
      ? groupGoals(goals.data ?? [], trackList, "Loose aims")
      : goals.data && goals.data.length > 0
        ? [
            {
              key: "partner",
              label: `${partnerName}'s goals`,
              emoji: "🎯",
              color: accent,
              goals: goals.data,
            },
          ]
        : [];

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.createGoal({
        title: trimmed,
        description,
        trackId: trackId ? Number(trackId) : null,
        targetDate: targetDate || null,
      });
      setTitle("");
      setDescription("");
      setTrackId("");
      setTargetDate("");
      setAdding(false);
      goals.reload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <CelebrationLayer burst={burst} toast={toast} />

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Long game</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Goals with <span className="text-gradient">roots.</span>
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted">
            Big things, broken into honest bricks. Progress is the only number
            that matters here.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1"
          role="group"
          aria-label="Choose whose goals to view"
        >
          <button
            type="button"
            aria-pressed={view === "mine"}
            onClick={() => setView("mine")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              view === "mine"
                ? "bg-white/[0.09] text-white"
                : "text-white/45 hover:text-white",
            )}
          >
            My goals
          </button>
          <button
            type="button"
            aria-pressed={view === "partner"}
            onClick={() => setView("partner")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              view === "partner"
                ? "bg-white/[0.09] text-white"
                : "text-white/45 hover:text-white",
            )}
          >
            {partnerName}&apos;s goals
          </button>
        </div>
      </header>

      {view === "mine" ? (
        <SectionCard>
          <SectionHeader
            icon={<TargetIcon size={17} />}
            title="Add a goal"
            hint="If it matters, write it down. Vague goals die quietly."
            action={
              <button
                type="button"
                className={cn("btn-ghost px-3 py-1.5 text-xs", adding && "opacity-60")}
                onClick={() => setAdding((value) => !value)}
                aria-expanded={adding}
              >
                <PlusIcon size={14} />
                {adding ? "Close" : "New goal"}
              </button>
            }
          />

          {adding ? (
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-goal-title" className="field-label">
                    Title
                  </label>
                  <input
                    id="new-goal-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Kaggle Master"
                    maxLength={160}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="new-goal-track" className="field-label">
                    Track
                  </label>
                  <select
                    id="new-goal-track"
                    value={trackId}
                    onChange={(event) => setTrackId(event.target.value)}
                    className="field"
                  >
                    <option value="">No track</option>
                    {trackList.map((track) => (
                      <option key={track.id} value={track.id}>
                        {track.emoji} {track.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="new-goal-desc" className="field-label">
                  Why it matters
                </label>
                <textarea
                  id="new-goal-desc"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="The reason you will keep going when it gets boring."
                  className="field resize-y"
                />
              </div>

              <div className="max-w-[12rem]">
                <label htmlFor="new-goal-date" className="field-label">
                  Target date
                </label>
                <input
                  id="new-goal-date"
                  type="date"
                  value={targetDate}
                  onChange={(event) => setTargetDate(event.target.value)}
                  className="field"
                />
              </div>

              {error ? <ErrorNote message={error} /> : null}

              <button
                type="submit"
                className="btn-primary"
                disabled={busy || title.trim().length === 0}
              >
                <SparklesIcon size={15} />
                {busy ? "Adding…" : "Add goal"}
              </button>
            </form>
          ) : (
            <p className="text-sm text-muted">
              {goals.data && goals.data.length > 0
                ? `${goals.data.length} goals in motion. ${goals.data.reduce(
                    (sum, goal) => sum + goal.milestones.filter((m) => m.done).length,
                    0,
                  )} milestones cleared. Keep the roots growing.`
                : "No goals yet. Aim at something big enough to scare you a little."}
            </p>
          )}
        </SectionCard>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p className="text-sm text-soft">
            Read-only view. This is {partnerName}&apos;s board — no edits from here.
          </p>
          <Link href="/duo" className="btn-ghost px-3 py-1.5 text-xs">
            Send a cheer instead
          </Link>
        </div>
      )}

      {goals.loading && !goals.data ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : goals.error && !goals.data ? (
        <ErrorNote message={goals.error} onRetry={goals.reload} />
      ) : groups.length === 0 ? (
        <SectionCard>
          <EmptyState
            emoji={view === "mine" ? "🌱" : "🫧"}
            title={
              view === "mine" ? "No goals yet. Aim at something big." : "Nothing here yet."
            }
            hint={
              view === "mine"
                ? "A goal with three milestones beats a wish with zero. Add one above."
                : `${partnerName} has not planted goals here yet.`
            }
            action={
              view === "mine" ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setAdding(true)}
                >
                  <PlusIcon size={15} />
                  Add the first goal
                </button>
              ) : undefined
            }
          />
        </SectionCard>
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key}>
              <div className="mb-3 flex items-center gap-2">
                <span
                  className="grid size-8 place-items-center rounded-lg border text-sm"
                  style={{
                    borderColor: hexToRgba(group.color ?? accent, 0.25),
                    backgroundColor: hexToRgba(group.color ?? accent, 0.1),
                  }}
                  aria-hidden="true"
                >
                  {group.emoji}
                </span>
                <h2 className="font-display text-base font-semibold text-white">
                  {group.label}
                </h2>
                <span className="text-[0.68rem] tabular-nums text-white/30">
                  {group.goals.length}
                </span>
                <span className="h-px flex-1 bg-white/[0.06]" aria-hidden="true" />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {group.goals.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    tracks={trackList}
                    accent={group.color ?? accent}
                    readOnly={view === "partner"}
                    onChanged={goals.reload}
                    celebrate={celebrate}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
