"use client";

import { useState } from "react";
import { api, isAbort } from "@/client/core/api";
import { useDraftGuard } from "@/client/core/drafts";
import { em, type Notice } from "./flags";

/** Mounted only while editing, seeded once, so refreshes never touch the draft. */
function IntentionEditor({
  date,
  saved,
  onDone,
  onSaved,
  notify,
}: {
  date: string;
  saved: string;
  onDone: () => void;
  onSaved: () => Promise<unknown>;
  notify: (n: Notice | null) => void;
}) {
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  useDraftGuard(draft !== saved);

  async function save(value: string) {
    setBusy(true);
    notify(null);
    try {
      await api.setIntention(date, value.trim());
      onDone();
      await onSaved();
      notify({ kind: "ok", text: value.trim() ? "Saved." : "Intention cleared." });
    } catch (e) {
      if (!isAbort(e)) notify({ kind: "err", text: em(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save(draft);
      }}
    >
      <label className="field-label" htmlFor="mission">
        Intention
      </label>
      <input
        id="mission"
        className="field"
        value={draft}
        maxLength={140}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="What matters most today?"
      />
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" type="submit" disabled={busy}>
          Save
        </button>
        <button className="btn-ghost" type="button" disabled={busy} onClick={onDone}>
          Cancel
        </button>
        {saved ? (
          <button className="btn-ghost" type="button" disabled={busy} onClick={() => void save("")}>
            Clear
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function IntentionSection({
  date,
  mission,
  editing,
  setEditing,
  onSaved,
  notify,
}: {
  date: string;
  mission: string;
  editing: boolean;
  setEditing: (v: boolean) => void;
  onSaved: () => Promise<unknown>;
  notify: (n: Notice | null) => void;
}) {
  if (!editing && !mission) return null;
  return (
    <section aria-label="Intention">
      {editing ? (
        <IntentionEditor
          date={date}
          saved={mission}
          onDone={() => setEditing(false)}
          onSaved={onSaved}
          notify={notify}
        />
      ) : (
        <button type="button" className="min-h-[44px] w-full text-left" onClick={() => setEditing(true)}>
          <span className="meta block">
            Intention<span className="sr-only">, edit</span>
          </span>
          <span className="block text-[1.125rem] leading-6 font-semibold text-ink">{mission}</span>
        </button>
      )}
    </section>
  );
}
