"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import { MEMBERS, cn } from "@/lib/client/theme";
import type { Goal, Track } from "@/lib/types";
import { PlusIcon, SparklesIcon, TargetIcon } from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  GroupHeader,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import { AddGoalForm } from "./AddGoalForm";
import { GoalCard } from "./GoalCard";
import { groupGoals } from "./goalGroups";

export default function GoalsPage() {
  const me = useMe();
  const [view, setView] = useState<"mine" | "partner">("mine");
  const [adding, setAdding] = useState(false);
  const [focusGoalId, setFocusGoalId] = useState<number | null>(null);
  const addGoalRef = useRef<HTMLButtonElement>(null);

  const tracks = useApi<Track[]>("tracks", () => api.getTracks());
  const goals = useApi<Goal[]>(`goals:${view}`, () =>
    api.getGoals(view === "partner" ? "partner" : undefined),
  );

  const trackList = tracks.data ?? [];
  const partnerName = me.partner.nickname;
  const accent =
    view === "mine" ? MEMBERS[me.id].accent : MEMBERS[me.partner.id].accent;

  const groups =
    view === "mine"
      ? groupGoals(goals.data ?? [], trackList, "Loose aims")
      : (goals.data ?? []).length > 0
        ? [
            {
              key: "partner",
              label: `${partnerName}'s goals`,
              emoji: "🎯",
              color: accent,
              goals: goals.data ?? [],
            },
          ]
        : [];

  function handleGoalDeleted(goalId: number) {
    const ordered = groups.flatMap((group) => group.goals);
    const index = ordered.findIndex((goal) => goal.id === goalId);
    const next = ordered[index + 1] ?? ordered[index - 1];
    if (next) {
      setFocusGoalId(next.id);
      return;
    }
    setFocusGoalId(null);
    window.requestAnimationFrame(() => addGoalRef.current?.focus());
  }

  return (
    <div className="animate-fade-up min-w-0 space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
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
          className="inline-flex shrink-0 rounded-xl border border-white/10 bg-white/[0.03] p-1"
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
                : "text-white/60 hover:text-white",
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
                : "text-white/60 hover:text-white",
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
                ref={addGoalRef}
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => setAdding((value) => !value)}
                aria-expanded={adding}
              >
                <PlusIcon size={14} />
                {adding ? "Close" : "New goal"}
              </button>
            }
          />

          {adding ? (
            <AddGoalForm
              tracks={trackList}
              onCreated={() => {
                setAdding(false);
                goals.reload();
              }}
            />
          ) : (
            <p className="text-sm text-muted">
              {(goals.data ?? []).length > 0
                ? `${goals.data?.length} goals in motion. ${(goals.data ?? []).reduce(
                    (sum, goal) =>
                      sum + goal.milestones.filter((item) => item.done).length,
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
              view === "mine"
                ? "No goals yet. Aim at something big."
                : "Nothing here yet."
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
                  <SparklesIcon size={15} />
                  Add the first goal
                </button>
              ) : undefined
            }
          />
        </SectionCard>
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key} className="min-w-0">
              <GroupHeader
                emoji={group.emoji}
                label={group.label}
                count={String(group.goals.length)}
                color={group.color ?? accent}
                as="h2"
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {group.goals.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    tracks={trackList}
                    accent={group.color ?? accent}
                    readOnly={view === "partner"}
                    focusEdit={focusGoalId === goal.id}
                    onChanged={goals.reload}
                    onDeleted={handleGoalDeleted}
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
