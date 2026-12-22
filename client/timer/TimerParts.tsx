"use client";

import { discardTimer, saveTimerAsNew, saveTimerFocus, saveTimerWithoutTask } from "./focusTimer";
import { type FocusTimerSnapshot } from "./timerStore";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";

export function timerStatusLabel(s: FocusTimerSnapshot, remaining: number): string {
  if (!s.timer) return "";
  if (s.savingId) return "Saving…";
  if (s.pending) return "Not saved yet";
  if (remaining <= 0) return "Ready to save";
  return s.timer.running ? "Running" : "Paused";
}

/** What the save button does for the timer's current state, and what it says. */
export function timerSaveAction(
  s: FocusTimerSnapshot,
  idleLabel: string,
): { label: string; run: () => Promise<boolean> } {
  if (s.conflict) return { label: "Save as new entry", run: saveTimerAsNew };
  if (s.missingLink) return { label: "Save without task", run: saveTimerWithoutTask };
  return { label: s.pending && !s.savingId ? "Try again" : idleLabel, run: saveTimerFocus };
}

/** The one confirmation every way of discarding a timer goes through. */
export function TimerDiscardDialog({ open, onDone }: { open: boolean; onDone: () => void }) {
  return (
    <ConfirmDialog
      open={open}
      title="Discard this timer?"
      description="The elapsed time will not be saved."
      confirmLabel="Discard timer"
      onConfirm={() => {
        if (discardTimer()) onDone();
      }}
      onCancel={onDone}
    />
  );
}

/** Storage and save problems, said plainly next to the timer. */
export function TimerNotices({ s }: { s: FocusTimerSnapshot }) {
  return (
    <>
      {s.volatile ? (
        <p role="status" className="meta text-clay">
          This browser isn’t keeping the timer, so it will be lost if the page reloads.
        </p>
      ) : null}
      {s.error ? (
        <p role="alert" className="error-text">
          {s.error}
        </p>
      ) : null}
    </>
  );
}
