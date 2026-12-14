"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { useToast } from "@/components/providers/ToastProvider";
import { ErrorNote } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";

const MIN_LENGTH = 10;

/** Change your own password. The current one is required; other devices get signed out. */
export function ChangePasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { showToast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setCurrent("");
    setNext("");
    setRepeat("");
    setError(null);
    onClose();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (next.length < MIN_LENGTH) return setError(`The new password needs at least ${MIN_LENGTH} characters.`);
    if (next !== repeat) return setError("The new passwords don't match.");
    setSaving(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      close();
      showToast("Password changed. Your other devices were signed out.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const dirty = current !== "" || next !== "" || repeat !== "";
  return (
    <Sheet open={open} title="Change password" onClose={close} dirty={dirty && !saving}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="password-current" className="field-label">Current password</label>
          <input id="password-current" type="password" autoComplete="current-password" className="field"
            value={current} onChange={(event) => setCurrent(event.target.value)} data-testid="password-current" />
        </div>
        <div>
          <label htmlFor="password-next" className="field-label">New password</label>
          <input id="password-next" type="password" autoComplete="new-password" className="field"
            aria-describedby="password-hint" value={next} onChange={(event) => setNext(event.target.value)}
            data-testid="password-next" />
          <p id="password-hint" className="mt-1.5 text-xs text-faint">At least {MIN_LENGTH} characters.</p>
        </div>
        <div>
          <label htmlFor="password-repeat" className="field-label">New password again</label>
          <input id="password-repeat" type="password" autoComplete="new-password" className="field"
            value={repeat} onChange={(event) => setRepeat(event.target.value)} data-testid="password-repeat" />
        </div>
        {error ? <ErrorNote message={error} /> : null}
        <button type="submit" className="btn-primary w-full" disabled={saving || !current || !next}
          data-testid="password-save">
          {saving ? "Changing…" : "Change password"}
        </button>
        <p className="text-xs text-faint">
          Forgot it? On the computer running the app, run <code>npm run reset-password</code>.
        </p>
      </form>
    </Sheet>
  );
}
