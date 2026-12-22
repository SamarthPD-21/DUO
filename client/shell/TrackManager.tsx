"use client";

import { useEffect, useRef, useState } from "react";
import type { Track } from "@/shared/types";
import { api } from "@/client/core/api";
import { notifyDataChanged } from "@/client/core/live";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import { SECTION_SUMMARY } from "./accountParts";

const MAX_NAME_LENGTH = 80;

function nameTooLong(name: string) {
  return [...name.trim()].length > MAX_NAME_LENGTH;
}

/** Lists this person's tracks once opened, and lets them add or rename one. */
export function TrackManager() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Track | null>(null);
  const editField = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<number | null>(null);
  const newTrackField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing !== null) {
      editField.current?.focus();
      editField.current?.select();
    } else if (returnFocus.current !== null) {
      const target = document.getElementById(`edit-track-${returnFocus.current}`) ?? newTrackField.current;
      target?.focus();
      returnFocus.current = null;
    }
  }, [editing]);

  async function load() {
    if (tracks || loading) return;
    setLoading(true);
    setError(null);
    try {
      setTracks(await api.tracks());
    } catch {
      setError("Couldn’t load tracks.");
    } finally {
      setLoading(false);
    }
  }

  async function rename(e: React.FormEvent, id: number) {
    e.preventDefault();
    if (!editName.trim() || nameTooLong(editName) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const u = await api.renameTrack(id, editName.trim());
      setTracks((ts) => ts?.map((x) => (x.id === u.id ? u : x)) ?? null);
      setEditing(null);
      notifyDataChanged();
    } catch {
      setError("Couldn’t rename track. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!tracks || !name.trim() || nameTooLong(name) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const t = await api.createTrack(name.trim());
      setTracks((ts) => [...(ts ?? []), t]);
      setName("");
      notifyDataChanged();
    } catch {
      setError("Couldn’t add track. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteTarget || busy) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setError(null);
    try {
      await api.deleteTrack(id);
      setTracks((current) => current?.filter((track) => track.id !== id) ?? null);
      setEditing(null);
      notifyDataChanged();
    } catch {
      setError("Couldn’t delete track. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function startRename(t: Track) {
    returnFocus.current = t.id;
    setError(null);
    setEditing(t.id);
    setEditName(t.name);
  }

  return (
    <details
      className="group"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) void load();
      }}
    >
      <summary className={SECTION_SUMMARY}>
        <span>Tracks</span>
        <span className="meta group-open:hidden">Show</span>
        <span className="meta hidden group-open:inline">Hide</span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="meta">Add or edit your tracks. Use tracks to group tasks and goals.</p>
        {error ? (
          <p role="alert" className="error-text">
            {error}
          </p>
        ) : null}
        {tracks ? (
          <ul className="space-y-2">
            {tracks.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                {editing === t.id ? (
                  <form
                    className="flex w-full flex-wrap items-center gap-2"
                    onSubmit={(e) => rename(e, t.id)}
                  >
                    <label className="sr-only" htmlFor={`track-${t.id}`}>
                      Track name
                    </label>
                    <input
                      id={`track-${t.id}`}
                      ref={editField}
                      className="field min-w-0 flex-[1_1_12rem]"
                      value={editName}
                      readOnly={busy}
                      aria-describedby={nameTooLong(editName) ? `track-limit-${t.id}` : undefined}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <button
                      className="btn-primary"
                      type="submit"
                      disabled={busy || !editName.trim() || nameTooLong(editName)}
                    >
                      {busy ? "Saving…" : "Save"}
                    </button>
                    <button
                      className="btn-ghost"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setError(null);
                        setEditing(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      className="btn-link min-h-[44px] text-clay"
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(t)}
                    >
                      Delete track
                    </button>
                    {nameTooLong(editName) ? (
                      <p id={`track-limit-${t.id}`} className="error-text basis-full">
                        Use up to {MAX_NAME_LENGTH} characters.
                      </p>
                    ) : null}
                  </form>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 break-words text-[1rem] text-ink">{t.name}</span>
                    <button
                      id={`edit-track-${t.id}`}
                      className="btn-link min-h-[44px] shrink-0"
                      type="button"
                      aria-label={`Edit ${t.name}`}
                      disabled={busy || editing !== null}
                      onClick={() => startRename(t)}
                    >
                      Edit
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : loading ? (
          <p className="meta" role="status">
            Loading tracks…
          </p>
        ) : error ? (
          <button className="btn-link" type="button" onClick={() => void load()}>
            Try again
          </button>
        ) : null}
        <form className="flex items-end gap-2" onSubmit={add}>
          <div className="min-w-0 flex-1">
            <label className="field-label" htmlFor="new-track">
              New track
            </label>
            <input
              id="new-track"
              ref={newTrackField}
              className="field"
              value={name}
              readOnly={busy}
              aria-describedby={nameTooLong(name) ? "new-track-limit" : undefined}
              onChange={(e) => setName(e.target.value)}
              placeholder="Track name"
            />
            {nameTooLong(name) ? (
              <p id="new-track-limit" className="error-text">
                Use up to {MAX_NAME_LENGTH} characters.
              </p>
            ) : null}
          </div>
          <button
            className="btn-primary"
            type="submit"
            disabled={!tracks || busy || !name.trim() || nameTooLong(name)}
          >
            Add track
          </button>
        </form>
      </div>
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete track?"
        description={`Delete “${deleteTarget?.name ?? ""}”? Linked tasks, goals, focus sessions, and week blocks will be kept without a track.`}
        confirmLabel="Delete track"
        onConfirm={() => void remove()}
        onCancel={() => setDeleteTarget(null)}
      />
    </details>
  );
}
