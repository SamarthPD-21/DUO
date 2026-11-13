"use client";

import { useRef, useState } from "react";
import { api, type DeadlineInput } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import type { Deadline } from "@/lib/types";
import { CalendarIcon, PlusIcon } from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import { DeadlineForm } from "./DeadlineForm";
import { DeadlineRow } from "./DeadlineRow";

export default function DeadlinesPage() {
  const deadlines = useApi<Deadline[]>("deadlines", () => api.getDeadlines());
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [focusDeadlineId, setFocusDeadlineId] = useState<number | null>(null);
  const addDeadlineRef = useRef<HTMLButtonElement>(null);

  const list = deadlines.data ?? [];
  const upcoming = list
    .filter((deadline) => deadline.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const past = list
    .filter((deadline) => deadline.daysLeft < 0)
    .sort((a, b) => b.daysLeft - a.daysLeft);

  async function createDeadline(input: DeadlineInput) {
    await api.createDeadline(input);
    setAdding(false);
    deadlines.reload();
  }

  async function saveDeadline(id: number, input: DeadlineInput) {
    await api.updateDeadline(id, input);
    setEditingId(null);
    deadlines.reload();
  }

  async function removeDeadline(id: number) {
    const ordered = [...upcoming, ...past];
    const index = ordered.findIndex((deadline) => deadline.id === id);
    const next = ordered[index + 1] ?? ordered[index - 1];
    await api.deleteDeadline(id);
    if (next) {
      setFocusDeadlineId(next.id);
    } else {
      setFocusDeadlineId(null);
      window.requestAnimationFrame(() => addDeadlineRef.current?.focus());
    }
    deadlines.reload();
  }

  return (
    <div className="animate-fade-up min-w-0 space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">Shared calendar</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Deadlines, <span className="text-gradient">counted down.</span>
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted">
            Estimates are labeled. The clock is honest. Verify dates when the real
            announcements drop — then move the bricks early.
          </p>
        </div>
        <button
          ref={addDeadlineRef}
          type="button"
          className="btn-primary shrink-0"
          onClick={() => setAdding((value) => !value)}
          aria-expanded={adding}
        >
          <PlusIcon size={15} />
          {adding ? "Close" : "Add deadline"}
        </button>
      </header>

      {adding ? (
        <SectionCard>
          <SectionHeader
            icon={<CalendarIcon size={17} />}
            title="New deadline"
            hint="Shared by default. Assign it to one person if it is personal."
          />
          <DeadlineForm
            initial={null}
            submitLabel="Add deadline"
            onSubmit={createDeadline}
            onCancel={() => setAdding(false)}
          />
        </SectionCard>
      ) : null}

      <SectionCard>
        <SectionHeader
          icon={<CalendarIcon size={17} />}
          title="On the radar"
          hint={
            upcoming.length > 0
              ? `${upcoming.length} ahead. Plenty of time to start — use it.`
              : "Nothing ahead right now."
          }
        />

        {deadlines.loading && !deadlines.data ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : deadlines.error && !deadlines.data ? (
          <ErrorNote message={deadlines.error} onRetry={deadlines.reload} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            emoji="🗓️"
            title="No deadlines ahead."
            hint="Rare air. Add what's coming so future-you does not get ambushed."
            action={
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => setAdding(true)}
              >
                <PlusIcon size={13} />
                Add one
              </button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {upcoming.map((deadline) => (
              <DeadlineRow
                key={deadline.id}
                deadline={deadline}
                past={false}
                editing={editingId === deadline.id}
                focusEdit={focusDeadlineId === deadline.id}
                onEdit={() => setEditingId(deadline.id)}
                onCancelEdit={() => setEditingId(null)}
                onSave={(input) => saveDeadline(deadline.id, input)}
                onDelete={() => removeDeadline(deadline.id)}
              />
            ))}
          </ul>
        )}

        {past.length > 0 ? (
          <div className="mt-7">
            <h3 className="eyebrow">Past</h3>
            <ul className="mt-2 space-y-2">
              {past.map((deadline) => (
                <DeadlineRow
                  key={deadline.id}
                  deadline={deadline}
                  past
                  editing={editingId === deadline.id}
                  focusEdit={focusDeadlineId === deadline.id}
                  onEdit={() => setEditingId(deadline.id)}
                  onCancelEdit={() => setEditingId(null)}
                  onSave={(input) => saveDeadline(deadline.id, input)}
                  onDelete={() => removeDeadline(deadline.id)}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}
