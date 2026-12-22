"use client";

import { useEffect, useState } from "react";
import type { Problem } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { Sheet } from "@/client/ui/Sheet";
import { platformName } from "./SolvePicker";
import { EditProblemSheet } from "./EditProblemSheet";

export function ProblemLogSheet({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [items, setItems] = useState<Problem[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [editing, setEditing] = useState<Problem | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<Problem | null>(null);

  async function remove(p: Problem) {
    setDeleting(null);
    setBusy(p.id);
    setErr(null);
    try {
      await api.deleteProblem(p.id);
      setItems((v) => v.filter((x) => x.id !== p.id));
      await onChanged();
    } catch (e) {
      if (e instanceof ApiError && e.code === "missing") {
        setItems((v) => v.filter((x) => x.id !== p.id));
        await onChanged();
      } else {
        setErr("Couldn’t delete problem. Try again.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function load(before?: number) {
    setLoading(true);
    try {
      const p = await api.problems(before);
      setItems((prev) =>
        before ? [...prev, ...p.items.filter((x) => !prev.some((y) => y.id === x.id))] : p.items,
      );
      setNext(p.next);
      setErr(null);
    } catch {
      setErr("Couldn’t load problem log.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setLoading(true);
      try {
        const p = await api.problems();
        if (cancelled) return;
        setItems(p.items);
        setNext(p.next);
        setErr(null);
      } catch {
        if (!cancelled) setErr("Couldn’t load problem log.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open]);

  async function saved() {
    setEditing(null);
    await load();
    await onChanged();
  }

  return (
    <Sheet open={open} title="Problem log" onClose={onClose} busy={busy !== null}>
      <div className="space-y-3">
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        {items.length === 0 && !loading ? (
          <p className="meta">No logged problems.</p>
        ) : (
          items.map((p) => (
            <div key={p.id} className="border-b border-rule pb-3">
              <p className="text-[1rem] text-ink break-words">{p.title}</p>
              <p className="meta">
                {platformName(p.platform)} · {p.solvedOn}
                {p.revisitOn ? ` · next review ${p.revisitOn}` : ""}
              </p>
              <div className="flex gap-3">
                <button type="button" className="btn-link min-w-[44px]" onClick={() => setEditing(p)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn-link min-w-[44px]"
                  disabled={busy === p.id}
                  onClick={() => setDeleting(p)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
        {next != null ? (
          <button type="button" className="btn-link" disabled={loading} onClick={() => void load(next)}>
            {loading ? "Loading…" : "Load more"}
          </button>
        ) : null}
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this problem?"
        description={
          deleting ? `This removes “${deleting.title}” and its review schedule from your log.` : ""
        }
        confirmLabel="Delete problem"
        onConfirm={() => {
          if (deleting) void remove(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
      <EditProblemSheet problem={editing} onClose={() => setEditing(null)} onSaved={saved} />
    </Sheet>
  );
}
