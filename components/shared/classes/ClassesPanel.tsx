"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import type { ClassInput, ClassSlot } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { useToast } from "@/components/providers/ToastProvider";
import { ConfirmDialog, ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { ClassForm } from "./ClassForm";
import { ClassRow } from "./ClassRow";
import { liveMarker, nowMinutes, sortSlots, todayWeekday, weekRuns } from "./schedule";

type Editing = { mode: "new"; weekday: number } | { mode: "edit"; slot: ClassSlot } | null;

/** Re-reads the clock every minute so the now/next marker moves on its own. */
function useMinuteClock() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(nowMinutes());
    const first = window.setTimeout(tick, 0);
    const handle = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(handle);
    };
  }, []);
  return now;
}

export function ClassesPanel({ adding, onAddingChange }: { adding: boolean; onAddingChange: (adding: boolean) => void }) {
  const me = useMe();
  const { showToast } = useToast();
  const classes = useApi<ClassSlot[]>("classes", () => api.listClasses());
  const [editing, setEditing] = useState<Editing>(null);
  const [confirming, setConfirming] = useState<ClassSlot | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const now = useMinuteClock();
  const weekday = todayWeekday();

  const list = sortSlots(classes.data ?? []);
  const today = list.filter((slot) => slot.weekday === weekday);
  const marker = now === null ? null : liveMarker(today, now);
  const activeEditing = editing ?? (adding ? { mode: "new" as const, weekday } : null);

  async function save(input: ClassInput) {
    if (editing?.mode === "edit") {
      await api.updateClass(editing.slot.id, input);
      showToast("Class updated.");
    } else {
      await api.createClass(input);
      showToast("Class added.");
    }
    setEditing(null);
    onAddingChange(false);
    classes.reload();
  }

  async function remove(slot: ClassSlot) {
    setConfirming(null);
    setDeleteError(null);
    // The row is about to disappear, so focus moves to the one stable control nearby.
    addButton.current?.focus();
    try {
      await api.deleteClass(slot.id);
      showToast("Class deleted.");
      classes.reload();
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : "Could not delete the class.");
    }
  }

  const open = (slot: ClassSlot) => setEditing({ mode: "edit", slot });

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          ref={addButton}
          type="button"
          className="btn-primary shrink-0"
          onClick={() => setEditing({ mode: "new", weekday })}
          data-testid="class-add"
        >
          <PlusIcon size={16} />
          Add a class
        </button>
      </div>

      {deleteError ? <ErrorNote message={deleteError} onDismiss={() => setDeleteError(null)} /> : null}

      {classes.loading && !classes.data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((row) => <Skeleton key={row} className="h-14 w-full" />)}
        </div>
      ) : classes.error && !classes.data ? (
        <ErrorNote message={classes.error} onRetry={classes.reload} />
      ) : list.length === 0 ? (
        <div className="border-y border-line py-10 text-center">
          <p className="text-sm text-soft">No classes yet. Add one and it repeats every week.</p>
          <button
            type="button"
            className="btn-ghost mt-4"
            onClick={() => setEditing({ mode: "new", weekday })}
            data-testid="class-add"
          >
            <PlusIcon size={15} />
            Add a class
          </button>
        </div>
      ) : (
        <>
          <section aria-labelledby="classes-today">
            <h2 id="classes-today" className="mb-2 font-display text-lg font-semibold">Today</h2>
            {today.length === 0 ? (
              <p className="border-y border-line py-4 text-sm text-faint">No classes today.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {today.map((slot) => (
                  <ClassRow
                    key={slot.id}
                    slot={slot}
                    marker={marker?.id === slot.id ? marker.kind : null}
                    onOpen={open}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="classes-week">
            <h2 id="classes-week" className="mb-2 font-display text-lg font-semibold">This week</h2>
            <ul className="divide-y divide-line border-y border-line">
              {weekRuns(list).map((run) =>
                run.kind === "free" ? (
                  <li key={`free-${run.from.value}`} className="py-3 text-sm text-faint">
                    {run.from.value === run.to.value ? run.from.long : `${run.from.short}-${run.to.short}`} free
                  </li>
                ) : (
                  <li key={run.day.value} className="py-3">
                    <h3 className={run.day.value === weekday ? "text-sm font-semibold text-chalk" : "text-sm text-muted"}>
                      {run.day.long}
                    </h3>
                    <ul>
                      {run.slots.map((slot) => (
                        <ClassRow key={slot.id} slot={slot} onOpen={open} compact />
                      ))}
                    </ul>
                  </li>
                ),
              )}
            </ul>
          </section>
        </>
      )}

      <Sheet
        open={activeEditing !== null}
        title={activeEditing?.mode === "edit" ? "Edit class" : "New class"}
        onClose={() => {
          setEditing(null);
          onAddingChange(false);
        }}
      >
        {activeEditing ? (
          <ClassForm
            key={activeEditing.mode === "edit" ? `edit-${activeEditing.slot.id}` : `new-${activeEditing.weekday}`}
            initial={activeEditing.mode === "edit" ? activeEditing.slot : null}
            defaultWeekday={activeEditing.mode === "new" ? activeEditing.weekday : weekday}
            defaultWho={me.id}
            submitLabel={activeEditing.mode === "edit" ? "Save" : "Add class"}
            onSubmit={save}
            onDelete={
              activeEditing.mode === "edit"
                ? () => {
                    const slot = activeEditing.slot;
                    setEditing(null);
                    setConfirming(slot);
                  }
                : undefined
            }
          />
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={confirming !== null}
        title="Delete this class?"
        description={confirming ? `"${confirming.title}" will be removed from the shared timetable.` : ""}
        confirmLabel="Delete class"
        onConfirm={() => {
          if (confirming) void remove(confirming);
        }}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
