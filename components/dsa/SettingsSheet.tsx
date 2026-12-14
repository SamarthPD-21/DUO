"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { ErrorNote } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { MinusIcon } from "./icons";
import { PlusIcon } from "@/components/icons";
import type { DsaMember, Judge } from "@/lib/types";
import { JUDGE_NAME, JUDGES } from "./format";

const HANDLE = /^[A-Za-z0-9_.-]{0,40}$/;

function handlesOf(member: DsaMember): Record<Judge, string> {
  const result: Record<Judge, string> = { leetcode: "", codeforces: "", codechef: "" };
  for (const judge of member.judges) result[judge.platform] = judge.handle;
  return result;
}

function SettingsForm({ member, onSaved }: { member: DsaMember; onSaved: () => void }) {
  const initial = handlesOf(member);
  const [handles, setHandles] = useState(initial);
  const [target, setTarget] = useState(member.target);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalid = JUDGES.filter((judge) => !HANDLE.test(handles[judge].trim()));

  async function save() {
    if (invalid.length) return;
    setSaving(true);
    setError(null);
    try {
      const changed = JUDGES.filter((judge) => handles[judge].trim() !== initial[judge]);
      if (changed.length) {
        await api.setHandles(Object.fromEntries(changed.map((judge) => [judge, handles[judge].trim()])));
      }
      if (target !== member.target) await api.setDsaSettings({ dailyTarget: target });
      onSaved();
    } catch (caught) {
      setError(`Couldn't save: ${errorMessage(caught)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-chalk">Your handles</legend>
        {JUDGES.map((judge) => (
          <div key={judge}>
            <label htmlFor={`handle-${judge}`} className="field-label">{JUDGE_NAME[judge]}</label>
            <input
              id={`handle-${judge}`}
              className="field"
              value={handles[judge]}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              placeholder="Leave empty to skip"
              aria-invalid={invalid.includes(judge) || undefined}
              onChange={(event) => setHandles({ ...handles, [judge]: event.target.value })}
              data-testid={`handle-${judge}`}
            />
            {invalid.includes(judge) ? (
              <p className="mt-1 text-xs text-danger">Letters, digits, dot, dash and underscore only.</p>
            ) : null}
          </div>
        ))}
      </fieldset>

      <div>
        <p id="target-label" className="field-label">Daily target</p>
        <div className="flex items-center gap-3" role="group" aria-labelledby="target-label">
          <button type="button" className="btn-ghost size-11 px-0" aria-label="One fewer problem"
            disabled={target <= 1} onClick={() => setTarget(target - 1)}>
            <MinusIcon size={16} />
          </button>
          <output className="w-24 text-center font-display text-2xl font-bold tabular" data-testid="dsa-target"
            aria-live="polite">
            {target}
            <span className="ml-1 text-sm font-medium text-muted">a day</span>
          </output>
          <button type="button" className="btn-ghost size-11 px-0" aria-label="One more problem"
            disabled={target >= 20} onClick={() => setTarget(target + 1)}>
            <PlusIcon size={16} />
          </button>
        </div>
      </div>

      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn-primary w-full" disabled={saving || invalid.length > 0}>
        {saving ? "Saving" : "Save"}
      </button>
    </form>
  );
}

export function SettingsSheet({
  open,
  member,
  onClose,
  onSaved,
}: {
  open: boolean;
  member: DsaMember;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} title="Handles and target" onClose={onClose}>
      {open ? <SettingsForm member={member} onSaved={onSaved} /> : null}
    </Sheet>
  );
}
