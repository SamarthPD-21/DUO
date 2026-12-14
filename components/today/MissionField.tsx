"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";

/** The day's one-line mission. Empty shows a quiet "Set a mission" button in its place. */
export function MissionField({
  mission,
  onSave,
}: {
  mission: string;
  onSave: (next: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // After saving or cancelling, focus goes back to the mission button instead of the page body.
  useEffect(() => {
    if (draft !== null || !returnFocus.current) return;
    returnFocus.current = false;
    editButton.current?.focus();
  }, [draft]);

  function close() {
    returnFocus.current = true;
    setError(null);
    setDraft(null);
  }

  async function commit() {
    if (draft === null || savingRef.current) return;
    const next = draft.trim();
    if (next === mission) {
      close();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave(next);
      close();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (draft !== null) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void commit();
        }}
      >
        <label htmlFor="mission" className="sr-only">Today&apos;s mission</label>
        <input
          id="mission"
          autoFocus
          value={draft}
          maxLength={140}
          readOnly={saving}
          aria-busy={saving || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "mission-error" : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
          placeholder="What would make today a win?"
          data-testid="mission-input"
          className="w-full border-b-2 border-team bg-transparent pb-1 font-display text-[1.0625rem] font-semibold text-chalk outline-none placeholder:text-faint"
        />
        {error ? (
          <p id="mission-error" role="alert" className="mt-2 text-sm text-danger">
            Couldn&apos;t save the mission: {error}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <button
      ref={editButton}
      type="button"
      className={cn(
        "block min-h-11 w-full rounded-lg text-left decoration-line-strong decoration-2 underline-offset-8 hover:underline",
        mission ? "font-display text-[1.0625rem] font-semibold text-chalk" : "text-sm text-muted",
      )}
      onClick={() => setDraft(mission)}
      data-testid="mission-edit"
    >
      {mission || "Set a mission"}
      {mission ? <span className="sr-only"> (edit mission)</span> : null}
    </button>
  );
}
