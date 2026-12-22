"use client";

import { useState } from "react";
import { api } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ProblemFields, toProblemIn, type ProblemDraft } from "./ProblemFields";

export function LogProblemSheet({
  open,
  onClose,
  date,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<ProblemDraft>({
    title: "",
    url: "",
    platform: "other",
    difficulty: "unknown",
    topics: "",
    notes: "",
    solvedOn: date,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.createProblem(toProblemIn(draft));
      await onSaved();
      onClose();
    } catch {
      setErr("Couldn’t save problem. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="Log problem" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={submit}>
        <ProblemFields
          idPrefix="p"
          draft={draft}
          onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          urlPlaceholder="https://..."
        />
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        <div className="sheet-actions">
          <button type="submit" className="btn-primary" disabled={busy || !draft.title.trim()}>
            {busy ? "Saving…" : "Save problem"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
