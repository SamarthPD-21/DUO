"use client";

import { useState } from "react";
import type { Milestone } from "@/shared/types";
import { api } from "@/client/core/api";
import { useCalmMotion } from "@/client/core/motion";
import { DrawnCheck } from "./WeekArt";

/** The milestone list inside a goal editor: tick, add and ask to delete steps. */
export function GoalMilestones({
  goalId,
  steps,
  readOnly,
  busy,
  paired = false,
  run,
  onDelete,
}: {
  goalId: number;
  steps: Milestone[];
  readOnly: boolean;
  busy: boolean;
  /** The partner's featured goal is complete too, so the last step draws a tied pair of checks. */
  paired?: boolean;
  /** Runs a milestone change through the goal editor, then refreshes. */
  run: (fn: () => Promise<unknown>) => void;
  onDelete: (step: Milestone) => void;
}) {
  const [stepTitle, setStepTitle] = useState("");
  // Set only once the server confirms the step that completes the list; any untick clears it.
  const [lastStep, setLastStep] = useState(false);
  const { reduced } = useCalmMotion();
  const doneCount = steps.filter((m) => m.done).length;
  const complete = steps.length > 0 && doneCount === steps.length;

  function tick(m: Milestone, done: boolean) {
    const last = done && steps.every((s) => s.id === m.id || s.done);
    if (!done) setLastStep(false);
    run(async () => {
      await api.updateMilestone(m.id, { done });
      if (last) setLastStep(true);
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = stepTitle.trim();
    if (!v) return;
    run(async () => {
      await api.createMilestone(goalId, v);
      setStepTitle("");
    });
  }

  return (
    <div className="border-t border-rule pt-3 space-y-2">
      <p className="text-[1rem] font-semibold text-ink">Milestones</p>
      <p className="meta flex items-center gap-2" role="status">
        <span>
          {doneCount}/{steps.length} done{complete && lastStep ? " · All steps done" : ""}
        </span>
        {complete && lastStep && !reduced ? <DrawnCheck paired={paired} play /> : null}
      </p>
      <ul className="space-y-2">
        {steps.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3">
            <label className="flex min-h-[44px] items-center gap-2">
              <input
                type="checkbox"
                checked={m.done}
                disabled={readOnly || busy}
                onChange={(e) => tick(m, e.target.checked)}
                className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
              />
              <span className={m.done ? "text-graphite line-through" : "text-ink"}>{m.title}</span>
            </label>
            {!readOnly ? (
              <button
                type="button"
                className="btn-link min-w-[44px] justify-end"
                disabled={busy}
                onClick={() => onDelete(m)}
              >
                Delete
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {!readOnly ? (
        <form className="flex gap-2" onSubmit={add}>
          <label className="sr-only" htmlFor="step-title">
            Milestone title
          </label>
          <input
            id="step-title"
            className="field"
            value={stepTitle}
            onChange={(e) => setStepTitle(e.target.value)}
            placeholder="Milestone"
            maxLength={200}
          />
          <button className="btn-ghost" type="submit" disabled={busy}>
            Add
          </button>
        </form>
      ) : null}
    </div>
  );
}
