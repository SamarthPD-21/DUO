"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/core/api";

const SHOW_TOGGLE =
  "absolute right-2 top-1/2 -translate-y-1/2 min-h-[44px] px-2 text-[0.875rem] font-semibold text-pine underline";

function AlertIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className="mt-0.5 shrink-0"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.8" fill="none" />
      <path d="M8 4.8v3.6M8 11.2v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function LoginForm({ lockMinutes }: { lockMinutes: number }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      router.replace("/");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "locked") {
        setError(`Sign-in is paused. Try again in ${lockMinutes} minutes.`);
      } else if (err instanceof ApiError && (err.code === "limited" || err.code === "unavailable")) {
        setError("Couldn’t sign in right now. Try again.");
      } else {
        setError("That password did not match. Try again.");
      }
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field pr-20"
            aria-describedby={error ? "login-error" : "login-note"}
          />
          <button
            type="button"
            className={SHOW_TOGGLE}
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <p id="login-note" className="mt-2 text-[0.875rem] leading-5 text-graphite">
          A mistake pauses new sign-ins for {lockMinutes} minutes.
        </p>
        {error ? (
          <p id="login-error" role="alert" className="mt-2 flex items-start gap-1.5 error-text">
            <AlertIcon />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
      <button type="submit" className="btn-primary w-full" disabled={busy || password.length === 0}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
