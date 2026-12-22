"use client";

import { useState } from "react";
import type { Problem, ProblemInput } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import { changedFields } from "@/client/core/changedFields";
import { Sheet } from "@/client/ui/Sheet";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { ProblemFields, toProblemIn, type ProblemDraft } from "./ProblemFields";

type Props = { onClose: () => void; onSaved: () => Promise<void> };

/** Edits one logged problem; shows nothing while no problem is chosen. */
export function EditProblemSheet({ problem, ...props }: Props & { problem: Problem | null }) {
  if (!problem) return null;
  return <EditProblemForm key={problem.id} problem={problem} {...props} />;
}

const fieldsOf = (p: Problem): ProblemInput => ({
  title: p.title,
  url: p.url,
  platform: p.platform,
  difficulty: p.difficulty,
  topics: p.topics,
  notes: p.notes,
  solvedOn: p.solvedOn,
});

function EditProblemForm({ problem, onClose, onSaved }: Props & { problem: Problem }) {
  const [draft, setDraft] = useState<ProblemDraft>({
    ...fieldsOf(problem),
    topics: problem.topics.join(", "),
  });
  const [urlEdited, setUrlEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  function change(patch: Partial<ProblemDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
    if (patch.url !== undefined) setUrlEdited(true);
  }

  async function saveAsNew() {
    setBusy(true);
    setErr(null);
    try {
      await api.createProblem(toProblemIn(draft));
      await onSaved();
    } catch {
      setErr("Couldn’t save as a new problem. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (gone) return;
    setBusy(true);
    setErr(null);
    try {
      const patch = changedFields(fieldsOf(problem), toProblemIn(draft));
      // Never send back a link the person didn't touch: an imported value may not be shown as-is.
      if (!urlEdited) delete patch.url;
      if (Object.keys(patch).length > 0) await api.updateProblem(problem.id, patch);
      await onSaved();
    } catch (e2) {
      if (e2 instanceof ApiError && e2.code === "missing") {
        setGone(true);
        setErr(null);
      } else if (e2 instanceof ApiError && e2.code === "conflict") {
        setErr("You already logged this link on that day.");
      } else {
        setErr("Couldn’t save problem. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={true} title="Edit problem" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={submit}>
        {gone ? (
          <GoneNotice
            what="problem"
            busy={busy}
            onSaveAsNew={() => void saveAsNew()}
            onDiscard={() => void onSaved()}
          />
        ) : null}
        <ProblemFields idPrefix="ep" draft={draft} onChange={change} />
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        {!gone ? (
          <div className="sheet-actions">
            <button type="submit" className="btn-primary" disabled={busy || !draft.title.trim()}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        ) : null}
      </form>
    </Sheet>
  );
}
