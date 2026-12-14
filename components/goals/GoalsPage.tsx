"use client";

import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import { springs } from "@/lib/client/motion";
import { MEMBERS, cn } from "@/lib/client/theme";
import type { Goal, Track } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { AddGoalForm } from "./AddGoalForm";
import { GoalCard } from "./GoalCard";
import { groupGoals } from "./goalGroups";

type View = "mine" | "partner";

/** `embedded` renders the heading as a section title, for when Goals sits inside the Plan page. */
export default function GoalsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const Heading = embedded ? "h2" : "h1";
  const me = useMe();
  const [view, setView] = useState<View>("mine");
  const [adding, setAdding] = useState(false);
  const [focusGoalId, setFocusGoalId] = useState<number | null>(null);
  const addGoalRef = useRef<HTMLButtonElement>(null);

  const tracks = useApi<Track[]>("tracks", () => api.getTracks());
  const goals = useApi<Goal[]>(`goals:${view}`, () => api.getGoals(view === "partner" ? "partner" : undefined));

  const trackList = tracks.data ?? [];
  const partnerName = me.partner.nickname;
  const accent = MEMBERS[view === "mine" ? me.id : me.partner.id].accent;
  const list = goals.data ?? [];

  const groups =
    view === "mine"
      ? groupGoals(list, trackList, "No track")
      : list.length > 0
        ? [{ key: "partner", label: `${partnerName}'s goals`, emoji: "", color: accent, goals: list }]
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

  const views: Array<{ key: View; label: string }> = [
    { key: "mine", label: "Mine" },
    { key: "partner", label: partnerName },
  ];

  return (
    <div className="min-w-0 space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Heading
            className={cn(
              "font-display font-extrabold text-chalk",
              embedded ? "text-2xl" : "text-4xl sm:text-5xl",
            )}
            style={{ fontVariationSettings: '"wdth" 80' }}
          >
            Goals
          </Heading>
          <p className="mt-2 max-w-xl text-sm text-muted">
            The long game: GSoC, LFX, Kaggle, exams. Each milestone is a brick in it.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <LayoutGroup id="goal-view">
            <div className="inline-flex rounded-xl border border-line p-1" role="group" aria-label="Whose goals to show">
              {views.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={view === item.key}
                  onClick={() => setView(item.key)}
                  className={cn(
                    "relative min-h-9 rounded-lg px-3.5 text-sm font-medium transition-colors duration-150",
                    view === item.key ? "text-chalk" : "text-faint hover:text-chalk",
                  )}
                >
                  {view === item.key ? (
                    <motion.span layoutId="goal-view-pill" className="absolute inset-0 rounded-lg bg-surface-2" transition={springs.snappy} />
                  ) : null}
                  <span className="relative">{item.label}</span>
                </button>
              ))}
            </div>
          </LayoutGroup>
          {view === "mine" ? (
            <button ref={addGoalRef} type="button" className="btn-primary" onClick={() => setAdding(true)}>
              <PlusIcon size={16} />
              New goal
            </button>
          ) : null}
        </div>
      </header>

      {view === "partner" ? (
        <p className="text-sm text-soft">
          You are looking at {partnerName}&apos;s goals. They are read-only here;{" "}
          <Link href="/duo" className="text-chalk underline decoration-line-strong underline-offset-4 hover:decoration-chalk">
            send a cheer
          </Link>{" "}
          instead.
        </p>
      ) : null}

      {goals.loading && !goals.data ? (
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : goals.error && !goals.data ? (
        <ErrorNote message={goals.error} onRetry={goals.reload} />
      ) : groups.length === 0 ? (
        <div className="border-y border-line py-10 text-center">
          <p className="font-display text-lg font-semibold text-chalk">
            {view === "mine" ? "No goals yet" : `${partnerName} has no goals here yet`}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            {view === "mine"
              ? "Pick something big enough to scare you a little, then break it into three milestones."
              : "When they add one, it shows up here."}
          </p>
          {view === "mine" ? (
            <button type="button" className="btn-primary mt-5" onClick={() => setAdding(true)}>
              <PlusIcon size={16} />
              Add your first goal
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-12">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`goal-group-${group.key}`} className="min-w-0">
              <h2 id={`goal-group-${group.key}`} className="mb-4 flex items-center gap-2 text-sm font-medium text-muted">
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: group.color ?? accent }} />
                {group.label}
                <span className="tabular text-faint">{group.goals.length}</span>
              </h2>
              <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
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

      <Sheet open={adding} title="New goal" onClose={() => setAdding(false)}>
        <AddGoalForm
          tracks={trackList}
          onCreated={() => {
            setAdding(false);
            goals.reload();
          }}
        />
      </Sheet>
    </div>
  );
}
