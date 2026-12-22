"use client";

import { useState } from "react";
import type { Task } from "@/shared/types";
import { Sheet } from "@/client/ui/Sheet";

/** Selection only. The page performs the move so its result shows outside this sheet. */
export function CarrySheet({
  open,
  tasks,
  onClose,
  onMove,
}: {
  open: boolean;
  tasks: Task[];
  onClose: () => void;
  onMove: (ids: number[]) => void;
}) {
  return (
    <Sheet open={open} title="From yesterday" onClose={onClose}>
      {open ? <CarryForm tasks={tasks} onClose={onClose} onMove={onMove} /> : <div />}
    </Sheet>
  );
}

function CarryForm({
  tasks,
  onClose,
  onMove,
}: {
  tasks: Task[];
  onClose: () => void;
  onMove: (ids: number[]) => void;
}) {
  const [ids, setIds] = useState(() => tasks.map((t) => t.id));
  const chosen = ids.filter((id) => tasks.some((t) => t.id === id));
  return (
    <div className="space-y-3">
      <p className="meta">Select tasks to move to today. They move together or not at all.</p>
      {tasks.map((t) => (
        <label key={t.id} className="flex min-h-[44px] items-center gap-3">
          <input
            type="checkbox"
            checked={ids.includes(t.id)}
            onChange={(e) =>
              setIds((prev) => (e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)))
            }
            className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
          />
          <span className="text-[1rem] text-ink">{t.title}</span>
        </label>
      ))}
      <div className="sheet-actions">
        <button
          type="button"
          className="btn-primary"
          disabled={chosen.length === 0}
          onClick={() => onMove(chosen)}
        >
          Move to today
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
