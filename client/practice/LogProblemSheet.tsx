"use client";

import { useState } from "react";
import { api } from "@/client/core/api";
import { useEditor } from "@/client/core/useEditor";
import { EditorSheet } from "@/client/ui/EditorSheet";
import type { IsoDate } from "@/shared/types";
import { ProblemFields, toProblemInput, type ProblemDraft } from "./ProblemFields";

export function LogProblemSheet({
  date,
  onClose,
  onSaved,
}: {
  date: IsoDate;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const editor = useEditor();
  const [draft, setDraft] = useState<ProblemDraft>({
    title: "",
    url: "",
    platform: "other",
    difficulty: "unknown",
    topics: "",
    notes: "",
    solvedOn: date,
  });

  const save = () =>
    void editor.attempt(
      async () => {
        await api.createProblem(toProblemInput(draft));
        await onSaved();
        onClose();
      },
      () => "Couldn’t save problem. Try again.",
    );

  return (
    <EditorSheet
      title="Log problem"
      what="problem"
      editor={editor}
      canSave={draft.title.trim() !== ""}
      saveLabel="Save problem"
      onSave={save}
      onClose={onClose}
    >
      <ProblemFields draft={draft} onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))} />
    </EditorSheet>
  );
}
