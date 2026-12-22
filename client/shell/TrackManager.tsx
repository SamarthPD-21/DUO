"use client";

import { useRef, useState } from "react";
import { api } from "@/client/core/api";
import { notifyDataChanged } from "@/client/core/live";
import { ConfirmDialog } from "@/client/ui/ConfirmDialog";
import type { Track } from "@/shared/types";
import { SECTION_SUMMARY } from "./accountParts";
import { nameFits, NameLimit, nameTooLong, TrackRow } from "./TrackRow";

/** Lists this person's tracks once opened, and lets them add, rename or delete one. */
export function TrackManager() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<Track | null>(null);
  const newTrack = useRef<HTMLInputElement>(null);

  async function run(work: () => Promise<void>, failure: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const load = () => run(async () => setTracks(await api.tracks()), "Couldn’t load tracks.");

  /** Saves a change, shows the new list and tells the page behind. */
  const change = (work: (list: Track[]) => Promise<Track[]>, failure: string) =>
    run(async () => {
      setTracks(await work(tracks ?? []));
      notifyDataChanged();
    }, failure);

  const rename = (id: number, next: string) =>
    change(async (list) => {
      const renamed = await api.renameTrack(id, next);
      setEditing(null);
      return list.map((track) => (track.id === id ? renamed : track));
    }, "Couldn’t rename track. Try again.");

  const add = () =>
    change(async (list) => {
      const added = await api.createTrack(name.trim());
      setName("");
      return [...list, added];
    }, "Couldn’t add track. Try again.");

  const remove = ({ id }: Track) =>
    change(async (list) => {
      await api.deleteTrack(id);
      setEditing(null);
      newTrack.current?.focus();
      return list.filter((track) => track.id !== id);
    }, "Couldn’t delete track. Try again.");

  return (
    <details
      className="group"
      onToggle={(event) => {
        if (event.currentTarget.open && !tracks) void load();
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
            {tracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                editing={editing === track.id}
                locked={editing !== null}
                busy={busy}
                onEdit={() => {
                  setError(null);
                  setEditing(track.id);
                }}
                onRename={(next) => void rename(track.id, next)}
                onDelete={() => setToDelete(track)}
                onCancel={() => {
                  setError(null);
                  setEditing(null);
                }}
              />
            ))}
          </ul>
        ) : busy ? (
          <p className="meta" role="status">
            Loading tracks…
          </p>
        ) : error ? (
          <button className="btn-link" type="button" onClick={() => void load()}>
            Try again
          </button>
        ) : null}
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (tracks && nameFits(name)) void add();
          }}
        >
          <div className="min-w-0 flex-1">
            <label className="field-label" htmlFor="new-track">
              New track
            </label>
            <input
              id="new-track"
              ref={newTrack}
              className="field"
              value={name}
              readOnly={busy}
              aria-describedby={nameTooLong(name) ? "new-track-limit" : undefined}
              onChange={(event) => setName(event.target.value)}
              placeholder="Track name"
            />
            <NameLimit name={name} id="new-track-limit" />
          </div>
          <button className="btn-primary" type="submit" disabled={!tracks || busy || !nameFits(name)}>
            Add track
          </button>
        </form>
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        title="Delete track?"
        description={`Delete “${toDelete?.name ?? ""}”? Linked tasks, goals, focus sessions, and week blocks will be kept without a track.`}
        confirmLabel="Delete track"
        onConfirm={() => {
          const track = toDelete;
          setToDelete(null);
          if (track) void remove(track);
        }}
        onCancel={() => setToDelete(null)}
      />
    </details>
  );
}
