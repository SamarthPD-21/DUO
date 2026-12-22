"use client";

import { useState } from "react";
import type { Judge, JudgeStats } from "@/shared/types";
import { api, ApiError, type SettingsPatch } from "@/client/core/api";
import { Sheet } from "@/client/ui/Sheet";
import { platformName } from "./SolvePicker";

const JUDGES = ["leetcode", "codeforces", "codechef"] as const;

function settingsError(e: unknown): string {
  if (e instanceof ApiError && e.code === "conflict") {
    const judge = JUDGES.find((p) => p === e.field);
    if (judge)
      return `The ${platformName(judge)} handle changed elsewhere. Close and reopen settings to review it.`;
  }
  const judge = e instanceof ApiError && e.code === "invalid" ? JUDGES.find((p) => p === e.field) : undefined;
  if (judge) return `That ${platformName(judge)} handle doesn’t look right. Nothing was saved.`;
  if (e instanceof ApiError && e.code === "invalid" && e.field === "target") {
    return "Daily target must be between 1 and 20. Nothing was saved.";
  }
  return "Couldn’t save settings. Nothing was changed. Try again.";
}

/** The handles stored on the server right now, one per judge ('' when not connected). */
async function storedHandles(): Promise<Record<Judge, string>> {
  const me = await api.me();
  const { judges } = await api.practice(me.today);
  const handle = (p: Judge) => judges.find((j) => j.platform === p)?.handle ?? "";
  return { leetcode: handle("leetcode"), codeforces: handle("codeforces"), codechef: handle("codechef") };
}

function HandleField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function SettingsSheet({
  open,
  onClose,
  judges,
  target,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  judges: JudgeStats[];
  target: number;
  onSaved: (judges?: JudgeStats[], target?: number) => Promise<void>;
}) {
  // What the form showed when it opened: only fields that differ from this are sent.
  const [base] = useState(() => {
    const handle = (p: Judge) => judges.find((j) => j.platform === p)?.handle ?? "";
    const handles: Record<Judge, string> = {
      leetcode: handle("leetcode"),
      codeforces: handle("codeforces"),
      codechef: handle("codechef"),
    };
    return { target, handles };
  });
  const [t, setT] = useState(String(target));
  const [lc, setLc] = useState(base.handles.leetcode);
  const [cf, setCf] = useState(base.handles.codeforces);
  const [cc, setCc] = useState(base.handles.codechef);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmQueue, setConfirmQueue] = useState<Judge[]>([]);
  const [pending, setPending] = useState<SettingsPatch | null>(null);

  async function save(patch: SettingsPatch) {
    setBusy(true);
    setErr(null);
    try {
      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }
      const savedJudges = await api.saveSettings(patch);
      await onSaved(savedJudges, patch.target);
      onClose();
      if (JUDGES.some((p) => patch[p]))
        void api
          .sync(false)
          .then(() => onSaved())
          .catch(() => {});
    } catch (e) {
      setErr(settingsError(e));
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const nextTarget = Number(t);
    if (!Number.isInteger(nextTarget) || nextTarget < 1 || nextTarget > 20) {
      setErr("Daily target must be a whole number from 1 to 20.");
      return;
    }
    const draft: Record<Judge, string> = { leetcode: lc.trim(), codeforces: cf.trim(), codechef: cc.trim() };
    // Decide against what is stored now, not what the page last showed: a handle saved or synced
    // since the sheet opened must never be replaced or disconnected without a confirmation.
    setBusy(true);
    setErr(null);
    // If that read fails, the handles shown at open stand in; the server still refuses a change
    // whose expected handle no longer matches.
    const stored = await storedHandles().catch(() => base.handles);
    setBusy(false);
    const patch: SettingsPatch = {};
    const changed = JUDGES.filter((p) => {
      const edited = draft[p] !== base.handles[p] || (draft[p] === "" && stored[p] !== "");
      return edited && draft[p] !== stored[p];
    });
    if (changed.length > 0) {
      const expectedHandles: Partial<Record<Judge, string>> = {};
      for (const p of changed) {
        patch[p] = draft[p];
        expectedHandles[p] = stored[p];
      }
      patch.expectedHandles = expectedHandles;
    }
    if (nextTarget !== base.target) patch.target = nextTarget;
    const replaced = changed.filter((p) => stored[p] !== "");
    if (replaced.length > 0) {
      setPending(patch);
      setConfirmQueue(replaced);
      return;
    }
    void save(patch);
  }

  const activeConfirm = confirmQueue[0] ?? null;
  const isDisconnect = activeConfirm !== null && pending !== null && pending[activeConfirm] === "";

  function cancelConfirm() {
    setConfirmQueue([]);
    setPending(null);
  }

  function advanceConfirm() {
    const rest = confirmQueue.slice(1);
    if (rest.length > 0) {
      setConfirmQueue(rest);
      return;
    }
    const h = pending;
    setConfirmQueue([]);
    setPending(null);
    if (h) void save(h);
  }

  return (
    <Sheet open={open} title="Handles and target" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        <div>
          <label className="field-label" htmlFor="target">
            Daily target
          </label>
          <input
            id="target"
            type="number"
            min={1}
            max={20}
            className="field"
            value={t}
            onChange={(e) => setT(e.target.value)}
          />
        </div>
        <HandleField id="lc" label="LeetCode handle" value={lc} onChange={setLc} />
        <HandleField id="cf" label="Codeforces handle" value={cf} onChange={setCf} />
        <HandleField id="cc" label="CodeChef handle" value={cc} onChange={setCc} />
        <p className="meta">
          Leave a handle empty to disconnect it. Changing or disconnecting a handle removes synced history for
          that judge.
        </p>
        {activeConfirm ? (
          <div
            role="group"
            aria-label={isDisconnect ? "Disconnect confirmation" : "Handle change confirmation"}
            className="space-y-2 border border-rule p-3"
          >
            <p className="text-[1rem] font-semibold text-ink">
              {isDisconnect ? "Disconnect this handle?" : `Change ${platformName(activeConfirm)} handle?`}
            </p>
            <p className="meta">
              {isDisconnect
                ? `Disconnecting ${platformName(activeConfirm)} removes synced history for this judge. ` +
                  "Manual problem logs stay."
                : "This removes synced history for this judge. Manual problem logs stay."}
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={advanceConfirm}>
                {isDisconnect ? "Disconnect" : "Change handle"}
              </button>
              <button type="button" className="btn-ghost" onClick={cancelConfirm}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}
        {err ? (
          <p role="alert" className="error-text">
            {err}
          </p>
        ) : null}
        <div className="sheet-actions">
          <button type="submit" className="btn-primary" disabled={busy || confirmQueue.length > 0}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
