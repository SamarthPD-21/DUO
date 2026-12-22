"use client";

import { useState } from "react";
import type { Checkin, Day } from "@/shared/types";
import { api } from "@/client/core/api";
import { notifyDataChanged } from "@/client/core/live";
import { Sheet } from "@/client/ui/Sheet";
import { changedFields } from "@/client/core/changedFields";

type Fields = {
  energy: string;
  mood: string;
  hours: string;
  wins: string;
  blockers: string;
  tomorrow: string;
};

function toFields(c: Checkin | null): Fields {
  return {
    energy: String(c?.energy ?? 3),
    mood: String(c?.mood ?? 3),
    hours: String(c?.hours ?? 0),
    wins: c?.wins ?? "",
    blockers: c?.blockers ?? "",
    tomorrow: c?.tomorrow ?? "",
  };
}

function sameFields(a: Fields, b: Fields) {
  return (Object.keys(a) as (keyof Fields)[]).every((k) => a[k] === b[k]);
}

function clampInt(v: string, lo: number, hi: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
}

const REFLECTIONS = ["wins", "blockers", "tomorrow"] as const;
const REFLECTION_MAX = 2000;

/** The typed patch for the fields that changed. Reflections are sent exactly as written. */
function toPatch(changed: Partial<Fields>): Partial<Checkin> {
  const patch: Partial<Checkin> = {};
  if (changed.energy !== undefined) patch.energy = clampInt(changed.energy, 1, 5);
  if (changed.mood !== undefined) patch.mood = clampInt(changed.mood, 1, 5);
  if (changed.hours !== undefined) patch.hours = Math.max(0, Math.min(24, Number(changed.hours) || 0));
  for (const k of REFLECTIONS) if (changed[k] !== undefined) patch[k] = changed[k];
  return patch;
}

/** The server counts characters, not UTF-16 units, so emoji count once here too. */
const tooLong = (f: Fields) => REFLECTIONS.find((k) => [...f[k]].length > REFLECTION_MAX);

/** The form mounts once per opening, so background refreshes never replace typed values. */
export function CheckinSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} title="Check-in" onClose={onClose} busy={busy}>
      {open ? <CheckinForm day={day} onClose={onClose} busy={busy} setBusy={setBusy} /> : <div />}
    </Sheet>
  );
}

function CheckinForm({
  day,
  onClose,
  busy,
  setBusy,
}: {
  day: Day;
  onClose: () => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const remote = toFields(day.checkin);
  const [base, setBase] = useState(remote);
  const [fields, setFields] = useState(remote);
  const [more, setMore] = useState(Boolean(remote.wins || remote.blockers || remote.tomorrow));
  const [err, setErr] = useState<string | null>(null);
  const dirty = !sameFields(fields, base);
  const remoteChanged = !sameFields(remote, base);

  // Adopt another device's save when nothing here is unsaved; otherwise keep the draft and say so.
  if (remoteChanged && !dirty) {
    setBase(remote);
    setFields(remote);
    if (remote.wins || remote.blockers || remote.tomorrow) setMore(true);
  }

  const canEdit = day.date <= day.me.today;
  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const v = e.target.value;
    setFields((f) => ({ ...f, [k]: v }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || busy) return;
    const long = tooLong(fields);
    if (long) {
      setErr(`Keep ${long} under ${REFLECTION_MAX} characters.`);
      return;
    }
    // Only what changed here is sent, so newer edits from another device to other fields survive.
    let patch = toPatch(changedFields(base, fields));
    if (Object.keys(patch).length === 0) {
      if (day.checkin) {
        onClose();
        return;
      }
      patch = toPatch({ energy: fields.energy, mood: fields.mood, hours: fields.hours });
    }
    setBusy(true);
    setErr(null);
    try {
      await api.patchCheckin(day.date, patch);
      setBusy(false);
      notifyDataChanged();
      onClose();
    } catch {
      setBusy(false);
      setErr("Couldn’t save check-in. Try again.");
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      {!canEdit ? <p className="meta">Future days can be planned, not checked in.</p> : null}
      {remoteChanged && dirty ? (
        <p className="meta" role="status">
          This check-in was updated on another device. Saving changes only the fields you edited here.
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-3 max-[420px]:grid-cols-1">
        <div>
          <label className="field-label" htmlFor="energy">
            Energy (1-5)
          </label>
          <input
            id="energy"
            type="number"
            min={1}
            max={5}
            className="field"
            value={fields.energy}
            onChange={set("energy")}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="mood">
            Mood (1-5)
          </label>
          <input
            id="mood"
            type="number"
            min={1}
            max={5}
            className="field"
            value={fields.mood}
            onChange={set("mood")}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="hours">
            Study hours
          </label>
          <input
            id="hours"
            type="number"
            min={0}
            max={24}
            step="any"
            className="field"
            value={fields.hours}
            onChange={set("hours")}
          />
        </div>
      </div>
      {more ? (
        <div className="space-y-3">
          <div>
            <label className="field-label" htmlFor="wins">
              Wins
            </label>
            <textarea id="wins" className="field min-h-[72px]" value={fields.wins} onChange={set("wins")} />
          </div>
          <div>
            <label className="field-label" htmlFor="blockers">
              Blockers
            </label>
            <textarea
              id="blockers"
              className="field min-h-[72px]"
              value={fields.blockers}
              onChange={set("blockers")}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="tomorrow">
              Tomorrow
            </label>
            <textarea
              id="tomorrow"
              className="field min-h-[72px]"
              value={fields.tomorrow}
              onChange={set("tomorrow")}
            />
          </div>
        </div>
      ) : (
        <button type="button" className="btn-link" onClick={() => setMore(true)}>
          Add a reflection
        </button>
      )}
      {err ? (
        <p role="alert" className="error-text">
          {err}
        </p>
      ) : null}
      <div className="sheet-actions">
        <button type="submit" className="btn-primary" disabled={busy || !canEdit}>
          {busy ? "Saving…" : "Save check-in"}
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}
