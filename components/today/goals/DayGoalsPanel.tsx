"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { motionTokens, springs } from "@/lib/client/motion";
import { cn, MEMBERS } from "@/lib/client/theme";
import type { DayGoal, DayPlan, Me, UserId } from "@/lib/types";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { useToast } from "@/components/providers/ToastProvider";
import { ErrorNote } from "@/components/ui";
import { TickBox } from "@/components/ui/TickBox";

export const MAX_DAY_GOALS = 8;

type Plans = Record<UserId, DayPlan>;

export function DayGoalsPanel({
  me,
  date,
  goals,
  setPlans,
  reload,
  onChanged,
  onTickConfirmed,
}: {
  me: Me;
  date: string;
  goals: DayGoal[];
  setPlans: (updater: (previous: Plans | null) => Plans | null) => void;
  reload: () => void;
  onChanged: () => void;
  /** Called once the server has accepted a goal being marked done. */
  onTickConfirmed: () => void;
}) {
  const { showUndo, showToast } = useToast();
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [focusTarget, setFocusTarget] = useState<number | "input" | null>(null);
  const currentDate = useRef(date);
  const deleting = useRef(new Set<number>());
  const inputRef = useRef<HTMLInputElement>(null);
  const color = MEMBERS[me.id].accent;
  const full = goals.length >= MAX_DAY_GOALS;

  useEffect(() => {
    currentDate.current = date;
  }, [date]);

  useEffect(() => {
    if (focusTarget === null) return;
    if (focusTarget === "input") inputRef.current?.focus();
    else document.getElementById(`day-goal-${focusTarget}`)?.focus();
  }, [focusTarget]);

  /** Applies a change to this person's goals, but only while the same day is still on screen. */
  function patchOwn(forDate: string, change: (list: DayGoal[]) => DayGoal[]) {
    if (currentDate.current !== forDate) return;
    setPlans((previous) =>
      previous ? { ...previous, [me.id]: { ...previous[me.id], goals: change(previous[me.id].goals) } } : previous,
    );
  }

  function mark(id: number, on: boolean) {
    setPending((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || adding || full) return;
    const forDate = date;
    setAdding(true);
    setError(null);
    try {
      const created = await api.createDayGoal({ date: forDate, title: trimmed });
      patchOwn(forDate, (list) => [...list, created]);
      setTitle("");
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAdding(false);
    }
  }

  async function toggle(goal: DayGoal, done: boolean) {
    if (pending.has(goal.id)) return;
    mark(goal.id, true);
    patchOwn(goal.date, (list) => list.map((g) => (g.id === goal.id ? { ...g, done, doneAt: done ? Date.now() : null } : g)));
    try {
      const updated = await api.updateDayGoal(goal.id, { done });
      patchOwn(goal.date, (list) => list.map((g) => (g.id === updated.id ? updated : g)));
      onChanged();
      if (done && currentDate.current === goal.date) onTickConfirmed();
    } catch (caught) {
      setError(errorMessage(caught));
      reload();
    } finally {
      mark(goal.id, false);
    }
  }

  async function remove(goal: DayGoal) {
    if (deleting.current.has(goal.id)) return;
    deleting.current.add(goal.id);
    const index = goals.findIndex((g) => g.id === goal.id);
    const next = goals[index + 1] ?? goals[index - 1];
    setFocusTarget(next ? next.id : "input");
    patchOwn(goal.date, (list) => list.filter((g) => g.id !== goal.id));
    try {
      await api.deleteDayGoal(goal.id);
      onChanged();
      showUndo("Goal removed.", () => {
        void api
          .createDayGoal({ date: goal.date, title: goal.title, trackId: goal.trackId })
          .then((created) => (goal.done ? api.updateDayGoal(created.id, { done: true }) : created))
          .then(() => {
            // A restore is not a new brick: reload instead of patching, so nothing celebrates.
            if (currentDate.current === goal.date) reload();
            onChanged();
          })
          .catch((caught: unknown) => showToast(errorMessage(caught), { tone: "error" }));
      });
    } catch (caught) {
      setError(errorMessage(caught));
      reload();
    } finally {
      deleting.current.delete(goal.id);
    }
  }

  const doneCount = goals.filter((goal) => goal.done).length;

  return (
    <section aria-labelledby="day-goals-heading">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="day-goals-heading" className="font-display text-lg font-semibold">Goals for today</h2>
        {goals.length > 0 ? (
          <span className="tabular text-sm text-faint">{doneCount}/{goals.length}</span>
        ) : null}
      </div>

      <ul className="divide-y divide-line border-y border-line" data-testid="day-goals">
        <AnimatePresence initial={false}>
          {goals.map((goal) => (
            <motion.li
              key={goal.id}
              layout="position"
              initial={{ opacity: 0, y: -motionTokens.distance.xs }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
              transition={springs.snappy}
              className="flex items-center gap-1"
            >
              <TickBox
                id={`day-goal-${goal.id}`}
                checked={goal.done}
                busy={pending.has(goal.id)}
                color={color}
                onChange={(next) => void toggle(goal, next)}
                testId="day-goal-toggle"
              />
              <label
                htmlFor={`day-goal-${goal.id}`}
                className={cn(
                  "min-w-0 flex-1 cursor-pointer py-3 text-[0.95rem] [overflow-wrap:anywhere] transition-colors duration-200",
                  goal.done ? "text-faint line-through decoration-faint/60" : "text-chalk",
                )}
              >
                {goal.title}
              </label>
              <button
                type="button"
                className="btn-icon text-faint hover:text-danger"
                aria-label={`Delete goal "${goal.title}"`}
                onClick={() => void remove(goal)}
              >
                <TrashIcon size={16} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        <li>
          <form onSubmit={add} className="flex items-center gap-1">
            <span className="inline-flex size-11 shrink-0 items-center justify-center text-faint" aria-hidden="true">
              <PlusIcon size={18} />
            </span>
            <label htmlFor="new-day-goal" className="sr-only">New goal for today</label>
            <input
              id="new-day-goal"
              ref={inputRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              readOnly={full}
              aria-disabled={full || undefined}
              aria-describedby={full ? "day-goals-full" : undefined}
              placeholder={full ? "No room for more goals today" : "Add a goal for today"}
              className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-3 text-[0.95rem] text-chalk placeholder:text-faint focus-visible:outline-2 focus-visible:outline-team"
              data-testid="day-goal-input"
            />
            {title.trim() && !full ? (
              <button type="submit" className="btn-ghost min-h-11 px-3 text-xs" disabled={adding}>
                Add
              </button>
            ) : null}
          </form>
        </li>
      </ul>
      {full ? (
        <p id="day-goals-full" className="mt-2 text-sm text-faint">
          That&apos;s {MAX_DAY_GOALS} goals. Finish some before adding more.
        </p>
      ) : null}
      {error ? (
        <div className="mt-2"><ErrorNote message={error} onDismiss={() => setError(null)} /></div>
      ) : null}
    </section>
  );
}
