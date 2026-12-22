"use client";

import { useState } from "react";
import { changedFields, trimmed } from "@/client/core/changedFields";
import { deleteIfPresent, useEditor } from "@/client/core/useEditor";

/** What every planner editor is given: a way to close, and a way to refresh the page behind it. */
export type EditorProps<T> = {
  /** The record as it was when opened, or null for a new one. */
  record: T | null;
  /** The record has disappeared from the page since. */
  missing: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

/**
 * The draft of one planner record, with create, save-only-what-changed and delete. The draft is seeded
 * once, so refreshes behind the sheet never replace what someone typed.
 */
export function useRecordEditor<T extends { id: number }, Input extends object>(
  { record, missing, onClose, onSaved }: EditorProps<T>,
  {
    initial,
    text,
    create,
    update,
    remove,
  }: {
    initial: () => Input;
    /** Fields saved without surrounding spaces. */
    text: (keyof Input)[];
    create: (input: Input) => Promise<unknown>;
    update: (id: number, patch: Partial<Input>) => Promise<unknown>;
    remove: (id: number) => Promise<unknown>;
  },
) {
  const [opened] = useState(initial);
  const [draft, setDraft] = useState(opened);
  const editor = useEditor(missing);

  /** Runs a change, refreshes the page and closes. */
  const run = (change: () => Promise<unknown>) =>
    void editor.attempt(async () => {
      await change();
      await onSaved();
      onClose();
    });

  return {
    editor,
    opened,
    draft,
    set: (patch: Partial<Input>) => setDraft((current) => ({ ...current, ...patch })),
    saveAsNew: () => run(() => create(trimmed(draft, text))),
    save: () =>
      run(async () => {
        if (!record) return create(trimmed(draft, text));
        const patch = trimmed(changedFields(opened, draft) as Input, text);
        if (Object.keys(patch).length > 0) await update(record.id, patch);
      }),
    remove: () =>
      run(async () => {
        if (record) await deleteIfPresent(() => remove(record.id));
      }),
  };
}
