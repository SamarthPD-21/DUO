"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client/api";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);

    try {
      await api.login(password);
      router.replace("/");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "locked") {
        return;
      }
      setError(
        caught instanceof ApiError && caught.status === 503
          ? caught.message
          : "That password did not open the door. Try again.",
      );
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-12">
      <div
        className="pointer-events-none absolute -left-32 top-[-10rem] size-[28rem] rounded-full bg-amber-500/15 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-32 top-1/4 size-[26rem] rounded-full bg-rose-500/15 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-[-14rem] left-1/3 size-[30rem] rounded-full bg-violet-600/20 blur-[120px]"
        aria-hidden="true"
      />

      <div className="animate-fade-up relative w-full max-w-md">
        <div className="text-center">
          <div
            className="mb-6 flex items-center justify-center gap-2"
            aria-hidden="true"
          >
            <span className="size-2 rounded-full bg-amber-400" />
            <span className="size-2 rounded-full bg-rose-500" />
            <span className="size-2 rounded-full bg-violet-500" />
          </div>

          <h1 className="font-display text-7xl font-bold leading-none tracking-tight sm:text-8xl">
            <span className="text-gradient">DUO</span>
          </h1>
          <p className="mt-4 text-sm font-semibold uppercase tracking-[0.32em] text-white/60">
            Samu + Sansu
          </p>
          <p className="mt-1 font-display text-xl font-medium tracking-tight text-white sm:text-2xl">
            vs The World
          </p>
        </div>

        <form onSubmit={handleSubmit} className="glass mt-10 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <label
              htmlFor="password"
              className="text-2xs font-semibold uppercase tracking-[0.2em] text-faint"
            >
              One password
            </label>
            <span className="text-3xs uppercase tracking-[0.14em] text-faint">
              Private
            </span>
          </div>

          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter the password"
            aria-describedby={error ? "login-error" : undefined}
            data-testid="login-password"
            className="field h-12 text-base"
          />

          {error ? (
            <p
              id="login-error"
              role="alert"
              className="mt-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy || password.length === 0}
            data-testid="login-submit"
            className="btn-primary mt-4 h-12 w-full text-base"
          >
            {busy ? "Opening the gate…" : "Enter DUO"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-faint">
          No usernames. No leaderboard. Just the two of you against the world.
        </p>
      </div>
    </main>
  );
}
