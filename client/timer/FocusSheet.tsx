"use client";

import { useState } from "react";
import type { Day } from "@/shared/types";
import { api } from "@/client/core/api";
import { useFocusTimer } from "./timerStore";
import { usePomoOffer } from "./pomodoro";
import { notifyDataChanged } from "@/client/core/live";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { PomodoroOffer } from "./PomodoroOffer";
import { ManualFocusForm } from "./ManualFocusForm";
import { FocusTimerPanel } from "./FocusTimerPanel";
import { FocusStartForm } from "./FocusStartForm";
import { FocusAlertControls, FocusTally } from "./FocusExtras";

const FOLD_SUMMARY =
  "flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite";

export function FocusSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  // A manual save or a delete in flight keeps the sheet open until its answer arrives.
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} title="Focus" onClose={onClose} busy={busy}>
      {open ? <FocusInner day={day} onClose={onClose} onBusy={setBusy} /> : <div />}
    </Sheet>
  );
}

function FocusInner({
  day,
  onClose,
  onBusy,
}: {
  day: Day;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const s = useFocusTimer(day.me.id);
  const offer = usePomoOffer(day.me.id);
  const [err, setErr] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const canFocus = day.date <= day.me.today;

  async function remove(id: number) {
    setConfirmId(null);
    onBusy(true);
    try {
      await api.deleteFocus(id);
      onBusy(false);
      notifyDataChanged();
      onClose();
    } catch {
      onBusy(false);
      setErr("Couldn’t delete focus. Try again.");
    }
  }

  return (
    <div className="space-y-4">
      {!canFocus ? <p className="meta">Focus can be logged on today or past days.</p> : null}
      <FocusTally day={day} />
      {s.timer ? <FocusTimerPanel day={day} /> : null}
      {!s.timer && offer ? <PomodoroOffer owner={day.me.id} date={day.date} disabled={!canFocus} /> : null}
      {!s.timer && !offer ? <FocusStartForm day={day} /> : null}
      <FocusAlertControls day={day} />

      <details className="border-t border-rule pt-3">
        <summary className={FOLD_SUMMARY}>Log manually</summary>
        <ManualFocusForm day={day} onSaved={onClose} onBusy={onBusy} />
      </details>

      <details className="border-t border-rule pt-3">
        <summary className={FOLD_SUMMARY}>Saved sessions</summary>
        <div className="mt-3 space-y-2">
          {day.focus.length === 0 ? <p className="meta">No focus sessions.</p> : null}
          {day.focus.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
              <div>
                <p className="text-[0.9375rem] text-ink">
                  {f.minutes} min{f.note ? ` · ${f.note}` : ""}
                </p>
                <p className="meta">{f.date}</p>
              </div>
              <button type="button" className="btn-link" onClick={() => setConfirmId(f.id)}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </details>
      {err ? (
        <p role="alert" className="error-text">
          {err}
        </p>
      ) : null}
      <ConfirmDialog
        open={confirmId !== null}
        title="Delete this focus session?"
        description="Its minutes will no longer count for this day."
        confirmLabel="Delete session"
        onConfirm={() => {
          if (confirmId !== null) void remove(confirmId);
        }}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  );
}
