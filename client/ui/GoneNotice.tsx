"use client";

/** Shown inside an editor whose record was deleted on another device. The draft stays in the form. */
export function GoneNotice({
  what,
  moved = false,
  busy = false,
  canSave = true,
  onSaveAsNew,
  onDiscard,
}: {
  what: string;
  /** Use "deleted or moved" wording for records that can leave the loaded range, like blocks. */
  moved?: boolean;
  busy?: boolean;
  canSave?: boolean;
  onSaveAsNew: () => void;
  onDiscard: () => void;
}) {
  return (
    <div role="alert" className="space-y-2 border border-clay p-3">
      <p className="text-[0.9375rem] font-semibold text-ink">
        This {what} was {moved ? "deleted or moved" : "deleted"} on another device.
      </p>
      <p className="meta">
        {canSave
          ? `Your changes are still here. Save them as a new ${what}, or discard them.`
          : "There is nothing left to change here."}
      </p>
      <div className="flex flex-wrap gap-2">
        {canSave ? (
          <button type="button" className="btn-primary" disabled={busy} onClick={onSaveAsNew}>
            {busy ? "Saving…" : `Save as new ${what}`}
          </button>
        ) : null}
        <button type="button" className="btn-ghost" disabled={busy} onClick={onDiscard}>
          {canSave ? "Discard" : "Close"}
        </button>
      </div>
    </div>
  );
}
