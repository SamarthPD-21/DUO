"use client";

import { useState } from "react";
import type { ClassInput, ClassSlot } from "@/shared/types";
import { api } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { changedFields } from "@/client/core/changedFields";
import { deleteIfPresent, trimmed, useEditor } from "./editor";
import { WEEKDAYS } from "./weekAgenda";

const fieldsOf = (c: ClassSlot): ClassInput => ({
  title: c.title,
  weekday: c.weekday,
  start: c.start,
  end: c.end,
  location: c.location,
  who: c.who,
  note: c.note,
});

const clean = (c: ClassInput): ClassInput => ({
  ...c,
  title: c.title.trim(),
  location: c.location.trim(),
  note: c.note.trim(),
});

export function ClassSheet({
  open,
  onClose,
  initial,
  missing = false,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial: ClassSlot | null;
  missing?: boolean;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [weekday, setWeekday] = useState(initial?.weekday ?? 1);
  const [start, setStart] = useState(initial?.start ?? "09:00");
  const [end, setEnd] = useState(initial?.end ?? "10:00");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [who, setWho] = useState<ClassInput["who"]>(initial?.who ?? "both");
  const [note, setNote] = useState(initial?.note ?? "");
  const [confirm, setConfirm] = useState(false);
  const ed = useEditor();
  const gone = Boolean(initial) && (missing || ed.gone);

  const fields = (): ClassInput => ({ title, weekday, start, end, location, who, note });
  const finish = async () => {
    await onSaved();
    onClose();
  };
  const saveAsNew = () =>
    ed.attempt(async () => {
      await api.createClass(clean(fields()));
      await finish();
    });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (gone) return;
    await ed.attempt(async () => {
      if (initial) {
        const patch = trimmed<ClassInput>(changedFields(fieldsOf(initial), fields()), [
          "title",
          "location",
          "note",
        ]);
        if (Object.keys(patch).length > 0) await api.updateClass(initial.id, patch);
      } else {
        await api.createClass(clean(fields()));
      }
      await finish();
    });
  }

  function remove() {
    if (!initial) return;
    setConfirm(false);
    void ed.attempt(async () => {
      await deleteIfPresent(() => api.deleteClass(initial.id));
      await finish();
    });
  }

  return (
    <Sheet open={open} title={initial ? "Edit class" : "Add class"} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={submit}>
        {gone ? (
          <GoneNotice what="class" busy={ed.busy} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} />
        ) : null}
        {initial && !gone ? <p className="meta text-clay">This changes the whole weekly series.</p> : null}
        <div>
          <label className="field-label" htmlFor="c-title">
            Title
          </label>
          <input
            id="c-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={80}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="c-day">
              Weekday
            </label>
            <select
              id="c-day"
              className="field"
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
            >
              {WEEKDAYS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="c-who">
              Who
            </label>
            <select
              id="c-who"
              className="field"
              value={who}
              onChange={(e) => setWho(e.target.value as ClassInput["who"])}
            >
              <option value="both">Both</option>
              <option value="samu">Samu</option>
              <option value="sansu">Sansu</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="c-start">
              Start
            </label>
            <input
              id="c-start"
              type="time"
              className="field"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="c-end">
              End
            </label>
            <input
              id="c-end"
              type="time"
              className="field"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="c-loc">
            Location
          </label>
          <input
            id="c-loc"
            className="field"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={80}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="c-note">
            Note
          </label>
          <textarea
            id="c-note"
            className="field min-h-[72px]"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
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
        title="Delete this class?"
        description="This removes the whole weekly series."
        confirmLabel="Delete class"
        onCancel={() => setConfirm(false)}
        onConfirm={remove}
      />
    </Sheet>
  );
}
