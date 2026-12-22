"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/client/core/api";
import { sayDate } from "@/client/core/dates";
import { deleteIfPresent } from "@/client/core/useEditor";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { Sheet } from "@/client/ui/Sheet";
import type { IsoDate, Problem } from "@/shared/types";
import { EditProblemSheet } from "./EditProblemSheet";
import { platformName } from "./SolvePicker";

/** Every problem logged by hand, newest first, with editing and deleting. */
export function ProblemLogSheet({
  open,
  onClose,
  today,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  today: IsoDate;
  onChanged: () => Promise<void>;
}) {
  const [items, setItems] = useState<Problem[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [editing, setEditing] = useState<Problem | null>(null);
  const [toDelete, setToDelete] = useState<Problem | null>(null);

  /** The latest read; answers to earlier ones are ignored. */
  const latest = useRef(0);

  /** Reads the newest page, or the page before `before` and adds it to the end. */
  const load = useCallback(async (before?: number) => {
    const mine = ++latest.current;
    setLoading(true);
    try {
      const page = await api.problems(before);
      if (mine !== latest.current) return;
      setItems((current) => (before ? [...current, ...page.items] : page.items));
      setNext(page.next);
      setError(null);
    } catch {
      if (mine === latest.current) setError("Couldn’t load problem log.");
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [open, load]);

  async function remove(problem: Problem) {
    setToDelete(null);
    setRemoving(problem.id);
    setError(null);
    try {
      await deleteIfPresent(() => api.deleteProblem(problem.id));
      setItems((current) => current.filter(({ id }) => id !== problem.id));
      await onChanged();
    } catch {
      setError("Couldn’t delete problem. Try again.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <Sheet open={open} title="Problem log" onClose={onClose} busy={removing !== null}>
      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="meta">{loading ? "Loading problems…" : "No logged problems."}</p>
      ) : (
        <ul className="divide-y divide-rule">
          {items.map((problem) => (
            <li key={problem.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-ink">{problem.title}</p>
                <p className="meta">
                  {platformName(problem.platform)} · {sayDate(problem.solvedOn, today)}
                  {problem.revisitOn ? ` · review ${sayDate(problem.revisitOn, today)}` : ""}
                </p>
              </div>
              <button
                type="button"
                className="btn-link justify-end"
                aria-label={`Edit ${problem.title}`}
                onClick={() => setEditing(problem)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-link"
                aria-label={`Delete ${problem.title}`}
                disabled={removing === problem.id}
                onClick={() => setToDelete(problem)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {next === null ? null : (
        <button type="button" className="btn-link" disabled={loading} onClick={() => void load(next)}>
          {loading ? "Loading…" : "Load more"}
        </button>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this problem?"
        description={
          toDelete ? `This removes “${toDelete.title}” and its review schedule from your log.` : ""
        }
        confirmLabel="Delete problem"
        onConfirm={() => toDelete && void remove(toDelete)}
        onCancel={() => setToDelete(null)}
      />
      {editing ? (
        <EditProblemSheet
          key={editing.id}
          problem={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
            await onChanged();
          }}
        />
      ) : null}
    </Sheet>
  );
}
