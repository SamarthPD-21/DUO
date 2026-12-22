"use client";

import { useState } from "react";
import type { Editor } from "@/client/core/useEditor";
import { ConfirmDialog } from "./ConfirmDialog";
import { GoneNotice } from "./GoneNotice";
import { Sheet } from "./Sheet";

/**
 * A sheet holding one form: its fields, the error line, Save, and Delete with a confirmation. When the
 * record was deleted elsewhere it offers to save the draft as a new record instead.
 */
export function EditorSheet({
  title,
  what,
  moved,
  editor,
  canSave,
  saveLabel = "Save",
  readOnly = false,
  onSave,
  onSaveAsNew,
  onClose,
  onDiscard = onClose,
  removal,
  actions,
  footer,
  children,
}: {
  title: string;
  /** The kind of record, as used in sentences: "block", "goal". */
  what: string;
  /** The record may have been moved out of the loaded range rather than deleted. */
  moved?: boolean;
  editor: Editor;
  canSave: boolean;
  saveLabel?: string;
  readOnly?: boolean;
  onSave: () => void;
  onSaveAsNew?: () => void;
  onClose: () => void;
  onDiscard?: () => void;
  /** Present when the record exists and may be deleted. */
  removal?: { description: string; run: () => void };
  /** Extra buttons between Save and Delete. */
  actions?: React.ReactNode;
  /** Content below the form that saves on its own. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, gone } = editor;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!readOnly && !gone && !busy) onSave();
  }

  return (
    <Sheet open title={title} onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={submit}>
        {gone && onSaveAsNew ? (
          <GoneNotice
            what={what}
            moved={moved}
            busy={busy}
            canSave={!readOnly}
            onSaveAsNew={onSaveAsNew}
            onDiscard={onDiscard}
          />
        ) : null}
        {children}
        {error ? (
          <p role="alert" className="error-text">
            {error}
          </p>
        ) : null}
        {gone ? null : readOnly ? (
          <p className="meta">You can view this {what}, but only the owner can change it.</p>
        ) : (
          <div className="sheet-actions">
            <button type="submit" className="btn-primary" disabled={busy || !canSave}>
              {busy ? "Saving…" : saveLabel}
            </button>
            {actions}
            {removal ? (
              <button
                type="button"
                className="btn-ghost ml-auto border-clay! text-clay!"
                disabled={busy}
                onClick={() => setConfirming(true)}
              >
                Delete
              </button>
            ) : null}
          </div>
        )}
      </form>
      {gone ? null : footer}
      {removal ? (
        <ConfirmDialog
          open={confirming}
          title={`Delete this ${what}?`}
          description={removal.description}
          confirmLabel={`Delete ${what}`}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            removal.run();
          }}
        />
      ) : null}
    </Sheet>
  );
}
