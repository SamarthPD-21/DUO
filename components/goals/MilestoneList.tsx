"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";
import type { Goal } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { PlusIcon, XIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";

export function MilestoneList({
  goal,
  readOnly,
  onChanged,
}: {
  goal: Goal;
  readOnly: boolean;
  onChanged: () => void;
}) {
  const { celebrate, showUndo, showToast } = useToast();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [focusId, setFocusId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const addRef = useRef<HTMLInputElement>(null);

  const ordered = [...goal.milestones].sort((a, b) => a.sort - b.sort);

  useEffect(() => {
    if (focusId === null) return;
    const element = checkboxRefs.current.get(focusId);
    if (element) element.focus();
    else addRef.current?.focus();
  }, [focusId]);

  function markPending(id: number, value: boolean) {
    setPending((previous) => {
      const next = new Set(previous);
      if (value) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    setError(null);
    try {
      await api.createMilestone(goal.id, trimmed);
      setTitle("");
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAdding(false);
    }
  }

  async function toggle(goalId: number, id: number, done: boolean) {
    if (pending.has(id)) return;
    setError(null);
    markPending(id, true);
    try {
      await api.updateMilestone(id, { done });
      if (done) celebrate();
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      markPending(id, false);
    }
  }

  async function remove(id: number, milestoneTitle: string) {
    setError(null);
    const index = ordered.findIndex((item) => item.id === id);
    const next = ordered[index + 1] ?? ordered[index - 1];
    if (next) setFocusId(next.id);
    else addRef.current?.focus();

    try {
      await api.deleteMilestone(id);
      onChanged();
      showUndo("Milestone deleted.", () => {
        void api
          .createMilestone(goal.id, milestoneTitle)
          .then(onChanged)
          .catch((caught: unknown) =>
            showToast(errorMessage(caught), { tone: "error" }),
          );
      });
    } catch (caught) {
      setError(errorMessage(caught));
      onChanged();
    }
  }

  return (
    <div className="mt-4">
      <p className="eyebrow">Milestones</p>
      {goal.milestones.length === 0 ? (
        <p className="mt-2 text-xs text-faint">
          No milestones yet. Break it into bricks.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {ordered.map((milestone) => (
            <li
              key={milestone.id}
              className="group flex items-center gap-2 rounded-lg px-1 py-1 transition hover:bg-white/[0.03]"
            >
              <input
                ref={(element) => {
                  if (element) checkboxRefs.current.set(milestone.id, element);
                }}
                id={`milestone-${milestone.id}`}
                type="checkbox"
                checked={milestone.done}
                disabled={readOnly || pending.has(milestone.id)}
                onChange={(event) =>
                  void toggle(goal.id, milestone.id, event.target.checked)
                }
                aria-label={`Mark milestone "${milestone.title}" ${
                  milestone.done ? "not done" : "done"
                }`}
                className="size-4 shrink-0 cursor-pointer rounded accent-emerald-400 disabled:cursor-wait"
              />
              <label
                htmlFor={`milestone-${milestone.id}`}
                className={cn(
                  "min-w-0 flex-1 text-xs",
                  milestone.done
                    ? "text-faint line-through"
                    : "cursor-pointer text-soft",
                )}
              >
                {milestone.title}
              </label>
              {!readOnly ? (
                <button
                  type="button"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-rose-500/10 hover:text-rose-300"
                  aria-label={`Delete milestone ${milestone.title}`}
                  onClick={() => void remove(milestone.id, milestone.title)}
                >
                  <XIcon size={12} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {!readOnly ? (
        <form onSubmit={handleAdd} className="mt-2 flex gap-2">
          <input
            ref={addRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Add a milestone…"
            aria-label={`Add milestone to ${goal.title}`}
            maxLength={160}
            className="field flex-1 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="btn-ghost px-2.5 py-1.5 text-xs"
            disabled={adding || title.trim().length === 0}
          >
            <PlusIcon size={13} />
            Add
          </button>
        </form>
      ) : null}

      {error ? (
        <div className="mt-2">
          <ErrorNote message={error} onDismiss={() => setError(null)} />
        </div>
      ) : null}
    </div>
  );
}
