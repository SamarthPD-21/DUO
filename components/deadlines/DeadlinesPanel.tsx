"use client";

import { useRef, useState } from "react";
import { api, type DeadlineInput } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import type { Deadline } from "@/lib/types";
import { PlusIcon } from "@/components/icons";
import { ErrorNote, Skeleton } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { DeadlineForm } from "./DeadlineForm";
import { DeadlineRow } from "./DeadlineRow";

export function DeadlinesPanel() {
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
    <div className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {upcoming.length > 0
            ? `${upcoming.length} ahead, counted down. Estimates are labelled; check them when the real dates drop.`
            : "Nothing ahead right now."}
        </p>
        <button
          ref={addDeadlineRef}
          type="button"
          className="btn-primary shrink-0"
          onClick={() => setAdding(true)}
        >
          <PlusIcon size={16} />
          Add deadline
        </button>
      </div>

      {deadlines.loading && !deadlines.data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-16 w-full" />
          ))}
        </div>
      ) : deadlines.error && !deadlines.data ? (
        <ErrorNote message={deadlines.error} onRetry={deadlines.reload} />
      ) : upcoming.length === 0 ? (
        <p className="border-y border-line py-10 text-center text-sm text-soft">
          No deadlines ahead. Add what is coming so neither of you gets surprised.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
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
        <section aria-labelledby="deadlines-past" className="pt-4">
          <h2 id="deadlines-past" className="mb-2 font-display text-lg font-semibold text-muted">Past</h2>
          <ul className="divide-y divide-line border-y border-line">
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
        </section>
      ) : null}

      <Sheet open={adding} title="New deadline" onClose={() => setAdding(false)}>
        {adding ? (
          <DeadlineForm
            initial={null}
            submitLabel="Add deadline"
            onSubmit={createDeadline}
            onCancel={() => setAdding(false)}
          />
        ) : null}
      </Sheet>
    </div>
  );
}
