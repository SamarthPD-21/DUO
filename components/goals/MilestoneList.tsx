"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";
import type { Goal } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { PlusIcon, XIcon } from "@/components/icons";
import { ErrorNote } from "@/components/ui";
import { StaticCheck } from "@/components/ui/StaticCheck";
import { TickBox } from "@/components/ui/TickBox";

export function MilestoneList({
  goal,
  accent,
  readOnly,
  onChanged,
}: {
  goal: Goal;
  accent: string;
  readOnly: boolean;
  onChanged: () => void;
}) {
  const { celebrate, showUndo, showToast } = useToast();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());
  // Optimistic ticks, shown until the reloaded goal brings the saved state.
  const [overrides, setOverrides] = useState<Map<number, boolean>>(new Map());
  const [focusId, setFocusId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const addRef = useRef<HTMLInputElement>(null);

  const ordered = [...goal.milestones]
    .sort((a, b) => a.sort - b.sort)
    .map((milestone) => ({ ...milestone, done: overrides.get(milestone.id) ?? milestone.done }));

  // Once the server copy agrees with an optimistic tick, the override is no longer needed.
  useEffect(() => {
    if (overrides.size === 0) return;
    const stale = goal.milestones.filter((m) => overrides.get(m.id) === m.done && !pending.has(m.id));
    if (stale.length === 0) return;
    const frame = window.requestAnimationFrame(() =>
      setOverrides((previous) => {
        const next = new Map(previous);
        for (const milestone of stale) next.delete(milestone.id);
        return next;
      }),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [goal.milestones, overrides, pending]);

  function override(id: number, done: boolean | null) {
    setOverrides((previous) => {
      const next = new Map(previous);
      if (done === null) next.delete(id);
      else next.set(id, done);
      return next;
    });
  }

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
    override(id, done);
    try {
      await api.updateMilestone(id, { done });
      if (done) celebrate();
      onChanged();
    } catch (caught) {
      override(id, null);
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
      <h4 className="text-xs font-medium text-muted">Milestones</h4>
      {goal.milestones.length === 0 ? (
        <p className="mt-1 text-sm text-faint">No milestones yet. Break it into bricks.</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {ordered.map((milestone) => (
            <li key={milestone.id} className="flex items-center gap-1">
              {readOnly ? (
                <span className="flex min-w-0 flex-1 items-start gap-3 py-2.5 pl-3 text-sm">
                  <StaticCheck done={milestone.done} color={accent} />
                  <span className={milestone.done ? "text-faint line-through decoration-faint/60" : "text-soft"}>
                    {milestone.title}
                  </span>
                  <span className="sr-only">{milestone.done ? "(done)" : "(not done yet)"}</span>
                </span>
              ) : (
                <>
                  <TickBox
                    id={`milestone-${milestone.id}`}
                    inputRef={(element) => {
                      if (element) checkboxRefs.current.set(milestone.id, element);
                    }}
                    checked={milestone.done}
                    busy={pending.has(milestone.id)}
                    color={accent}
                    onChange={(next) => void toggle(goal.id, milestone.id, next)}
                  />
                  <label
                    htmlFor={`milestone-${milestone.id}`}
                    className={cn(
                      "min-w-0 flex-1 cursor-pointer py-2.5 text-sm",
                      milestone.done ? "text-faint line-through decoration-faint/60" : "text-soft",
                    )}
                  >
                    {milestone.title}
                  </label>
                </>
              )}
              {!readOnly ? (
                <button
                  type="button"
                  className="btn-icon text-faint hover:text-danger"
                  aria-label={`Delete milestone ${milestone.title}`}
                  onClick={() => void remove(milestone.id, milestone.title)}
                >
                  <XIcon size={14} />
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
            placeholder="Add a milestone"
            aria-label={`Add milestone to ${goal.title}`}
            maxLength={160}
            className="field min-w-0 flex-1 py-2 text-sm"
          />
          <button
            type="submit"
            className="btn-ghost shrink-0 text-xs"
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
