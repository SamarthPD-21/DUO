"use client";

import { useEffect, useRef, useState } from "react";
import type { Track } from "@/shared/types";

const MAX_NAME_LENGTH = 80;

export const nameTooLong = (name: string) => [...name.trim()].length > MAX_NAME_LENGTH;
export const nameFits = (name: string) => name.trim() !== "" && !nameTooLong(name);

export function NameLimit({ name, id }: { name: string; id: string }) {
  return nameTooLong(name) ? (
    <p id={id} className="error-text basis-full">
      Use up to {MAX_NAME_LENGTH} characters.
    </p>
  ) : null;
}

/** The rename form that takes a track's place while it is being edited. */
function RenameTrack({
  track,
  busy,
  onRename,
  onDelete,
  onCancel,
}: {
  track: Track;
  busy: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(track.name);
  const field = useRef<HTMLInputElement>(null);
  const limit = `track-limit-${track.id}`;

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (nameFits(name) && !busy) onRename(name.trim());
      }}
    >
      <input
        ref={field}
        aria-label="Track name"
        aria-describedby={nameTooLong(name) ? limit : undefined}
        className="field min-w-0 flex-[1_1_12rem]"
        value={name}
        readOnly={busy}
        onChange={(event) => setName(event.target.value)}
      />
      <button className="btn-primary" type="submit" disabled={busy || !nameFits(name)}>
        {busy ? "Saving…" : "Save"}
      </button>
      <button className="btn-ghost" type="button" disabled={busy} onClick={onCancel}>
        Cancel
      </button>
      <button className="btn-link text-clay!" type="button" disabled={busy} onClick={onDelete}>
        Delete track
      </button>
      <NameLimit name={name} id={limit} />
    </form>
  );
}

export function TrackRow({
  track,
  editing,
  locked,
  busy,
  onEdit,
  ...form
}: {
  track: Track;
  editing: boolean;
  /** Another track is being edited. */
  locked: boolean;
  busy: boolean;
  onEdit: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const edit = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // Closing the form gives focus back to the button that opened it, once that is enabled again.
  useEffect(() => {
    if (editing) wasEditing.current = true;
    else if (wasEditing.current && !busy) {
      wasEditing.current = false;
      edit.current?.focus();
    }
  }, [editing, busy]);

  return (
    <li className="flex items-center gap-2">
      {editing ? (
        <RenameTrack track={track} busy={busy} {...form} />
      ) : (
        <>
          <span className="min-w-0 flex-1 break-words text-ink">{track.name}</span>
          <button
            ref={edit}
            className="btn-link shrink-0"
            type="button"
            aria-label={`Edit ${track.name}`}
            disabled={busy || locked}
            onClick={onEdit}
          >
            Edit
          </button>
        </>
      )}
    </li>
  );
}
