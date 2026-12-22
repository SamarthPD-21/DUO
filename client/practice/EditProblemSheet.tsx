"use client";

import { useState } from "react";
import { api, ApiError } from "@/client/core/api";
import { changedFields } from "@/client/core/changedFields";
import { useEditor } from "@/client/core/useEditor";
import { EditorSheet } from "@/client/ui/EditorSheet";
import type { Problem, ProblemInput } from "@/shared/types";
import { ProblemFields, toProblemInput, type ProblemDraft } from "./ProblemFields";

const inputOf = (problem: Problem): ProblemInput => ({
  title: problem.title,
  url: problem.url,
  platform: problem.platform,
  difficulty: problem.difficulty,
  topics: problem.topics,
  notes: problem.notes,
  solvedOn: problem.solvedOn,
});

/** Edits one logged problem. `onSaved` refreshes the log and closes the sheet. */
export function EditProblemSheet({
  problem,
  onClose,
  onSaved,
}: {
  problem: Problem;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const editor = useEditor();
  const [linkEdited, setLinkEdited] = useState(false);
  const [draft, setDraft] = useState<ProblemDraft>({
    ...inputOf(problem),
    topics: problem.topics.join(", "),
  });

  function change(patch: Partial<ProblemDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    if (patch.url !== undefined) setLinkEdited(true);
  }

  const save = () =>
    void editor.attempt(
      async () => {
        const patch = changedFields(inputOf(problem), toProblemInput(draft));
        // Never send back a link the person didn't touch: a stored value may not be shown as it is.
        if (!linkEdited) delete patch.url;
        if (Object.keys(patch).length > 0) await api.updateProblem(problem.id, patch);
        await onSaved();
      },
      (error) =>
        error instanceof ApiError && error.code === "conflict"
          ? "You already logged this link on that day."
          : "Couldn’t save problem. Try again.",
    );

  const saveAsNew = () =>
    void editor.attempt(
      async () => {
        await api.createProblem(toProblemInput(draft));
        await onSaved();
      },
      () => "Couldn’t save as a new problem. Try again.",
    );

  return (
    <EditorSheet
      title="Edit problem"
      what="problem"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      saveLabel="Save changes"
      onSave={save}
      onSaveAsNew={saveAsNew}
      onClose={onClose}
      onDiscard={() => void onSaved()}
    >
      <ProblemFields draft={draft} onChange={change} />
    </EditorSheet>
  );
}
