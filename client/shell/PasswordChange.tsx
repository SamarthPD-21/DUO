"use client";

import { useState } from "react";
import { api, ApiError } from "@/client/core/api";
import { SECTION_SUMMARY } from "./accountParts";

type Message = { kind: "ok" | "err"; text: string };

function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  minLength,
}: {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="password"
        autoComplete={autoComplete}
        className="field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        minLength={minLength}
      />
    </div>
  );
}

export function PasswordChange() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Message | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== repeat) {
      setMsg({ kind: "err", text: "The new passwords do not match." });
      return;
    }
    if (next.length < 10) {
      setMsg({ kind: "err", text: "Use at least 10 characters." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await api.changePassword(current, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      setMsg({ kind: "ok", text: "Password changed." });
    } catch (err) {
      if (err instanceof ApiError && err.code === "limited") {
        setMsg({ kind: "err", text: "Too many attempts. Try again later." });
      } else {
        setMsg({ kind: "err", text: "Couldn’t change password. Check your current password." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="group">
      <summary className={SECTION_SUMMARY}>
        <span>Change password</span>
        <span className="meta group-open:hidden">Show</span>
        <span className="meta hidden group-open:inline">Hide</span>
      </summary>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <PasswordField
          id="pw-current"
          label="Current password"
          autoComplete="current-password"
          value={current}
          onChange={setCurrent}
        />
        <PasswordField
          id="pw-next"
          label="New password"
          autoComplete="new-password"
          value={next}
          onChange={setNext}
          minLength={10}
        />
        <PasswordField
          id="pw-repeat"
          label="Repeat new password"
          autoComplete="new-password"
          value={repeat}
          onChange={setRepeat}
          minLength={10}
        />
        {msg ? (
          <p
            role={msg.kind === "err" ? "alert" : "status"}
            className={msg.kind === "err" ? "error-text" : "meta text-pine"}
          >
            {msg.text}
          </p>
        ) : null}
        <div className="sheet-actions">
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save password"}
          </button>
        </div>
      </form>
    </details>
  );
}
