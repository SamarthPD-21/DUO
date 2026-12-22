"use client";

import { useState } from "react";
import type { Deadline, DeadlineInput } from "@/shared/types";
import { api } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { changedFields } from "@/client/core/changedFields";
import { deleteIfPresent, trimmed, useEditor } from "./editor";

const fieldsOf = (d: Deadline): DeadlineInput => ({
  title: d.title,
  date: d.date,
  who: d.who,
  note: d.note,
  isEstimate: d.isEstimate,
});

const clean = (v: DeadlineInput): DeadlineInput => ({ ...v, title: v.title.trim(), note: v.note.trim() });

export function DeadlineSheet({
  open,
  onClose,
  initial,
  missing = false,
  selectedDate,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial: Deadline | null;
  missing?: boolean;
  selectedDate: string;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? selectedDate);
  const [who, setWho] = useState<DeadlineInput["who"]>(initial?.who ?? "both");
  const [note, setNote] = useState(initial?.note ?? "");
  const [isEstimate, setIsEstimate] = useState(initial?.isEstimate ?? false);
  const [confirm, setConfirm] = useState(false);
  const ed = useEditor();
  const gone = Boolean(initial) && (missing || ed.gone);

  const fields = (): DeadlineInput => ({ title, date, who, note, isEstimate });
  const finish = async () => {
    await onSaved();
    onClose();
  };
  const saveAsNew = () =>
    ed.attempt(async () => {
      await api.createDeadline(clean(fields()));
      await finish();
    });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (gone) return;
    await ed.attempt(async () => {
      if (initial) {
        const patch = trimmed<DeadlineInput>(changedFields(fieldsOf(initial), fields()), ["title", "note"]);
        if (Object.keys(patch).length > 0) await api.updateDeadline(initial.id, patch);
      } else {
        await api.createDeadline(clean(fields()));
      }
      await finish();
    });
  }

  function remove() {
    if (!initial) return;
    setConfirm(false);
    void ed.attempt(async () => {
      await deleteIfPresent(() => api.deleteDeadline(initial.id));
      await finish();
    });
  }

  return (
    <Sheet open={open} title={initial ? "Edit deadline" : "Add deadline"} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={submit}>
        {gone ? (
          <GoneNotice
            what="deadline"
            busy={ed.busy}
            onSaveAsNew={() => void saveAsNew()}
            onDiscard={onClose}
          />
        ) : null}
        <div>
          <label className="field-label" htmlFor="d-title">
            Title
          </label>
          <input
            id="d-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="d-date">
              Date
            </label>
            <input
              id="d-date"
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="d-who">
              Who
            </label>
            <select
              id="d-who"
              className="field"
              value={who}
              onChange={(e) => setWho(e.target.value as DeadlineInput["who"])}
            >
              <option value="both">Both</option>
              <option value="samu">Samu</option>
              <option value="sansu">Sansu</option>
            </select>
          </div>
        </div>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="checkbox"
            checked={isEstimate}
            onChange={(e) => setIsEstimate(e.target.checked)}
            className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
          />
          <span>Estimated date</span>
        </label>
        <div>
          <label className="field-label" htmlFor="d-note">
            Note
          </label>
          <textarea
            id="d-note"
            className="field min-h-[72px]"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
          />
        </div>
        {ed.err ? (
          <p role="alert" className="error-text">
            {ed.err}
          </p>
        ) : null}
        {!gone ? (
          <div className="sheet-actions">
            <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>
              {ed.busy ? "Saving…" : "Save"}
            </button>
            {initial ? (
              <button
                type="button"
                className="btn-ghost !border-clay !text-clay"
                disabled={ed.busy}
                onClick={() => setConfirm(true)}
              >
                Delete
              </button>
            ) : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog
        open={confirm}
        title="Delete this deadline?"
        description="This removes the deadline."
        confirmLabel="Delete deadline"
        onCancel={() => setConfirm(false)}
        onConfirm={remove}
      />
    </Sheet>
  );
}
