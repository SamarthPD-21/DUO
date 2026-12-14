"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { motionTokens, springs } from "@/lib/client/motion";

// The wordmark bricks: two on top (Samu, Sansu), one long one underneath (the two of them together).
const BRICKS = [
  { className: "h-6 w-10 bg-samu", delay: 0 },
  { className: "h-6 w-10 bg-sansu", delay: 0.08 },
  { className: "col-span-2 h-6 bg-chalk", delay: 0.2 },
];

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();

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
    <main className="flex min-h-dvh flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-sm">
        <div aria-hidden="true" className="grid w-fit grid-cols-2 gap-1.5">
          {BRICKS.map((brick) => (
            <motion.span
              key={brick.className}
              className={`rounded-[6px] ${brick.className}`}
              initial={reduce ? false : { y: -48, opacity: 0, rotate: -6 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ ...springs.bouncy, delay: brick.delay }}
            />
          ))}
        </div>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: motionTokens.distance.sm }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth, delay: reduce ? 0 : 0.35 }}
        >
          <h1
            className="mt-8 font-display text-5xl leading-[0.95] font-extrabold text-chalk sm:text-6xl"
            style={{ fontVariationSettings: '"wdth" 75' }}
          >
            Samu &amp; Sansu
          </h1>
          <p className="mt-3 text-lg text-muted">Two of you, against the world.</p>

          <form onSubmit={handleSubmit} className="mt-10">
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby={error ? "login-error" : "login-hint"}
                data-testid="login-password"
                className="field h-12 pr-12 text-base"
              />
              <button
                type="button"
                className="btn-icon absolute right-1 top-1/2 -translate-y-1/2 text-muted hover:text-chalk"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10.7 6.3A11 11 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3.8 4.3M9.9 9.9A2.7 2.7 0 0 0 12 14.7c.8 0 1.6-.4 2.1-1M6.2 6.2C2.9 8.2 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.2-.8" />
                    <path d="m3 3 18 18" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                    <circle cx="12" cy="12" r="2.7" />
                  </svg>
                )}
              </button>
            </div>
            <p id="login-hint" className="mt-2 text-[0.8125rem] text-muted">
              Your password identifies you as Samu or Sansu.
            </p>

            {error ? (
              <p
                id="login-error"
                role="alert"
                className="mt-3 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-[#ffc2ba]"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy || password.length === 0}
              data-testid="login-submit"
              className="btn-primary mt-6 h-12 w-full text-base"
            >
              {busy ? "Signing in" : "Sign in"}
            </button>
          </form>
        </motion.div>
      </div>
    </main>
  );
}
