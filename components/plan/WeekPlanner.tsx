"use client";

import { useMemo, useRef, useState } from "react";
import { PlusIcon } from "@/components/icons";
import { ConfirmDialog, ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/lib/client/api";
import { addDays, todayISO } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import type { PlanDay, PlanItem, TimeBlockInput, Track } from "@/lib/types";
import { Agenda } from "./Agenda";
import { BlockForm } from "./BlockForm";
import { blockId, weekDates, weekStart } from "./planUtils";
import { WeekStrip } from "./WeekStrip";

function patchItem(days: PlanDay[], id: string, patch: Partial<PlanItem>): PlanDay[] {
  return days.map((day) => ({
    ...day,
    items: day.items.map((item) => (item.kind === "block" && item.id === id ? { ...item, ...patch } : item)),
  }));
}

export function WeekPlanner() {
  const me = useMe();
  const { showToast } = useToast();
  const today = todayISO();
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PlanItem | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  const start = weekStart(selected);
  const dates = useMemo(() => weekDates(start), [start]);
  const plan = useApi<{ days: PlanDay[] }>(`plan:${start}`, () => api.getPlan(start, 7));
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());

  const days = useMemo(() => new Map((plan.data?.days ?? []).map((day) => [day.date, day])), [plan.data]);
  const trackNames = useMemo(
    () => new Map((tracks.data ?? []).map((track) => [track.id, track.name])),
    [tracks.data],
  );

  function shift(weeks: number) {
    const target = addDays(selected, weeks * 7);
    // Landing on the current week puts you back on today; otherwise keep the same weekday.
    setSelected(weekStart(target) === weekStart(today) ? today : target);
  }

  function updateDays(update: (days: PlanDay[]) => PlanDay[]) {
    plan.setData((previous) => (previous ? { days: update(previous.days) } : previous));
  }

  async function toggle(item: PlanItem, done: boolean) {
    const id = blockId(item);
    if (id === null) return;
    setBusyId(item.id);
    updateDays((list) => patchItem(list, item.id, { done }));
    try {
      await api.updateBlock(id, { done });
    } catch (caught) {
      updateDays((list) => patchItem(list, item.id, { done: !done }));
      showToast(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    const item = deleting;
    setDeleting(null);
    const id = item ? blockId(item) : null;
    if (!item || id === null) return;
    updateDays((list) => list.map((day) => ({ ...day, items: day.items.filter((entry) => entry !== item) })));
    try {
      await api.deleteBlock(id);
      window.requestAnimationFrame(() => addRef.current?.focus());
    } catch (caught) {
      showToast(errorMessage(caught));
      plan.reload();
    }
  }

  async function createBlock(input: TimeBlockInput) {
    await api.createBlock(input);
    setAdding(false);
    setSelected(input.date);
    plan.reload();
  }

  return (
    <section aria-labelledby="plan-week-title" className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="plan-week-title" className="font-display text-2xl font-extrabold text-chalk" style={{ fontVariationSettings: '"wdth" 80' }}>
          Week
        </h2>
        <button ref={addRef} type="button" className="btn-primary" onClick={() => setAdding(true)} data-testid="block-add">
          <PlusIcon size={16} />
          Add block
        </button>
      </div>

      <WeekStrip
        start={start}
        dates={dates}
        days={days}
        selected={selected}
        today={today}
        onSelect={setSelected}
        onShift={shift}
      />

      {plan.loading && !plan.data ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-2/3 rounded-xl" />
        </div>
      ) : plan.error && !plan.data ? (
        <ErrorNote message={plan.error} onRetry={plan.reload} />
      ) : (
        <Agenda
          date={selected}
          items={days.get(selected)?.items ?? []}
          meId={me.id}
          busyId={busyId}
          trackNames={trackNames}
          onToggle={toggle}
          onDelete={setDeleting}
          onAdd={() => setAdding(true)}
        />
      )}

      <Sheet open={adding} title="New time block" onClose={() => setAdding(false)}>
        <BlockForm key={selected} defaultDate={selected} tracks={tracks.data ?? []} onSubmit={createBlock} />
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this block?"
        description={deleting ? `"${deleting.title}" comes off the plan for both of you.` : ""}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
