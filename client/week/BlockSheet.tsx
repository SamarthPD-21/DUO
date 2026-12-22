"use client";

import { useState } from "react";
import type { Block, BlockInput } from "@/shared/types";
import { api } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { GoneNotice } from "@/client/ui/GoneNotice";
import { changedFields } from "@/client/core/changedFields";
import { deleteIfPresent, trimmed, useEditor } from "./editor";

type BlockDraft = BlockInput & { done: boolean };

function addMin(t: string, m: number) {
  const [hh, mm] = t.split(":").map(Number);
  const total = hh * 60 + mm + m;
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

function defaultStart(date: string, today: string, timeZone: string) {
  if (date !== today) return "09:00";
  const hourStr = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(
    new Date(),
  );
  const hh = Number(hourStr);
  if (!Number.isFinite(hh) || hh >= 23) return "09:00";
  return `${String(hh + 1).padStart(2, "0")}:00`;
}

const draftOf = (b: Block): BlockDraft => ({
  date: b.date,
  start: b.start,
  end: b.end,
  title: b.title,
  trackId: b.trackId,
  kind: b.kind,
  done: b.done,
});

export type BlockPreset = { title: string; start: string; end: string; note: string };

export function BlockSheet({
  open,
  onClose,
  date,
  today,
  timeZone,
  tracks,
  block,
  preset,
  missing = false,
  readOnly = false,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  today: string;
  timeZone: string;
  tracks: { id: number; name: string }[];
  block: Block | null;
  /** Starting values for a new block, with a line explaining what saving it means. */
  preset?: BlockPreset | null;
  missing?: boolean;
  readOnly?: boolean;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(block?.title ?? preset?.title ?? "");
  const [start, setStart] = useState(
    () => block?.start ?? preset?.start ?? defaultStart(date, today, timeZone),
  );
  const [end, setEnd] = useState(
    () => block?.end ?? preset?.end ?? addMin(defaultStart(date, today, timeZone), 30),
  );
  const [kind, setKind] = useState<BlockInput["kind"]>(block?.kind ?? "focus");
  const [trackId, setTrackId] = useState(block?.trackId ? String(block.trackId) : "");
  const [d, setD] = useState(block?.date ?? date);
  const [done, setDone] = useState(block?.done ?? false);
  const [confirm, setConfirm] = useState(false);
  const ed = useEditor();
  const gone = Boolean(block) && (missing || ed.gone);
  const canComplete = d <= today;

  const fields = (): BlockInput => ({
    date: d,
    start,
    end,
    title,
    trackId: trackId ? Number(trackId) : null,
    kind,
  });
  const finish = async () => {
    await onSaved();
    onClose();
  };
  const saveAsNew = () =>
    ed.attempt(async () => {
      await api.createBlock({ ...fields(), title: title.trim() });
      await finish();
    });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || gone) return;
    await ed.attempt(async () => {
      if (block) {
        const draft = { ...fields(), done: canComplete ? done : false };
        const patch = trimmed<BlockDraft>(changedFields(draftOf(block), draft), ["title"]);
        if (Object.keys(patch).length > 0) await api.updateBlock(block.id, patch);
      } else {
        await api.createBlock({ ...fields(), title: title.trim() });
      }
      await finish();
    });
  }

  function remove() {
    if (!block) return;
    setConfirm(false);
    void ed.attempt(async () => {
      await deleteIfPresent(() => api.deleteBlock(block.id));
      await finish();
    });
  }

  const sheetTitle = block ? (readOnly ? "Block" : "Edit block") : "Add block";
  return (
    <Sheet open={open} title={sheetTitle} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={submit}>
        {preset && !block ? <p className="meta">{preset.note}</p> : null}
        {gone ? (
          <GoneNotice
            what="block"
            moved
            busy={ed.busy}
            canSave={!readOnly}
            onSaveAsNew={() => void saveAsNew()}
            onDiscard={onClose}
          />
        ) : null}
        <div>
          <label className="field-label" htmlFor="b-title">
            Title
          </label>
          <input
            id="b-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={80}
            disabled={readOnly}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="b-start">
              Start
            </label>
            <input
              id="b-start"
              type="time"
              className="field"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="b-end">
              End
            </label>
            <input
              id="b-end"
              type="time"
              className="field"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              disabled={readOnly}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="b-date">
              Date
            </label>
            <input
              id="b-date"
              type="date"
              className="field"
              value={d}
              onChange={(e) => setD(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="b-kind">
              Kind
            </label>
            <select
              id="b-kind"
              className="field"
              value={kind}
              onChange={(e) => setKind(e.target.value as BlockInput["kind"])}
              disabled={readOnly}
            >
              <option value="focus">Focus</option>
              <option value="dsa">Practice</option>
              <option value="class">Class</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="b-track">
            Track
          </label>
          <select
            id="b-track"
            className="field"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            disabled={readOnly}
          >
            <option value="">No track</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        {block && !gone ? (
          <label className="flex min-h-[44px] items-center gap-3">
            <input
              type="checkbox"
              checked={canComplete ? done : false}
              onChange={(e) => setDone(e.target.checked)}
              disabled={readOnly || !canComplete}
              className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
            />
            <span>Done</span>
          </label>
        ) : null}
        {block && !canComplete ? (
          <p className="meta">Future blocks can be planned now and completed on that day.</p>
        ) : null}
        {ed.err ? (
          <p role="alert" className="error-text">
            {ed.err}
          </p>
        ) : null}
        {!gone ? (
          <div className="sheet-actions">
            {!readOnly ? (
              <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>
                {ed.busy ? "Saving…" : "Save"}
              </button>
            ) : null}
            {block && !readOnly ? (
              <button
                type="button"
                className="btn-ghost !border-clay !text-clay"
                disabled={ed.busy}
                onClick={() => setConfirm(true)}
              >
                Delete
              </button>
            ) : null}
            {readOnly ? (
              <p className="meta">You can view this block, but only the owner can change it.</p>
            ) : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog
        open={confirm}
        title="Delete this block?"
        description="This removes the block from the plan."
        confirmLabel="Delete block"
        onCancel={() => setConfirm(false)}
        onConfirm={remove}
      />
    </Sheet>
  );
}
