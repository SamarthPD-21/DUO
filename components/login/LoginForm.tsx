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
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={error ? "login-error" : "login-hint"}
              data-testid="login-password"
              className="field h-12 text-base"
            />
            <p id="login-hint" className="mt-2 text-xs text-faint">
              Your own password opens your own side.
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
              {busy ? "Opening" : "Open"}
            </button>
          </form>
        </motion.div>
      </div>
    </main>
  );
}
