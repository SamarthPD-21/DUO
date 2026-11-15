"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { motionTokens, springs } from "@/lib/client/motion";
import { randomEncouragement } from "@/lib/client/theme";

const UNDO_DURATION = 12_000;

interface Toast {
  id: number;
  text: string;
  tone: "celebrate" | "status" | "error";
  actionLabel?: string;
  onAction?: () => void;
  /** Shown but not announced, for when the page already announces the same change. */
  silent: boolean;
}

interface ToastOptions {
  tone?: Toast["tone"];
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
  silent?: boolean;
}

interface CelebrateOptions {
  silent?: boolean;
}

interface ToastApi {
  celebrate: (message?: string, options?: CelebrateOptions) => void;
  showToast: (text: string, options?: ToastOptions) => void;
  showUndo: (text: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_CLASS: Record<Toast["tone"], string> = {
  celebrate: "border-team/40 text-chalk",
  status: "border-line-strong text-soft",
  error: "border-danger/50 text-chalk",
};

const TONE_DOT: Record<Toast["tone"], string> = {
  celebrate: "bg-team",
  status: "bg-faint",
  error: "bg-danger",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const reduce = useReducedMotion();
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const remaining = useRef(0);
  const paused = useRef(false);
  const toastRef = useRef<Toast | null>(null);
  const nextId = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    clearTimer();
    toastRef.current = null;
    paused.current = false;
    setToast(null);
  }, [clearTimer]);

  const startCountdown = useCallback(
    (duration: number) => {
      clearTimer();
      remaining.current = duration;
      startedAt.current = Date.now();
      paused.current = false;
      timer.current = window.setTimeout(finish, duration);
    },
    [clearTimer, finish],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const pause = useCallback(() => {
    if (paused.current || timer.current === null) return;
    clearTimer();
    remaining.current = Math.max(
      0,
      remaining.current - (Date.now() - startedAt.current),
    );
    paused.current = true;
  }, [clearTimer]);

  const resume = useCallback(() => {
    if (!paused.current || toastRef.current === null) return;
    if (remaining.current <= 0) {
      finish();
      return;
    }
    paused.current = false;
    startedAt.current = Date.now();
    timer.current = window.setTimeout(finish, remaining.current);
  }, [finish]);

  const showToast = useCallback(
    (text: string, options: ToastOptions = {}) => {
      const next: Toast = {
        id: nextId.current++,
        text,
        tone: options.tone ?? "status",
        actionLabel: options.actionLabel,
        onAction: options.onAction,
        silent: options.silent ?? false,
      };
      toastRef.current = next;
      setToast(next);
      startCountdown(
        options.duration ?? (options.actionLabel ? UNDO_DURATION : 4000),
      );
    },
    [startCountdown],
  );

  const celebrate = useCallback(
    (message?: string, options: CelebrateOptions = {}) => {
      // An Undo is worth more than a cheer: never push it off screen.
      if (toastRef.current?.actionLabel) return;
      showToast(message ?? randomEncouragement(), {
        tone: "celebrate",
        duration: 2800,
        silent: options.silent,
      });
    },
    [showToast],
  );

  const showUndo = useCallback(
    (text: string, onUndo: () => void) => {
      showToast(text, {
        tone: "status",
        actionLabel: "Undo",
        onAction: onUndo,
        duration: UNDO_DURATION,
      });
    },
    [showToast],
  );

  useEffect(() => {
    if (!toast) return;
    // Only the Undo shortcut is global; Escape is handled on the toast itself so it never
    // steals the key from an open dialog.
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        toast.actionLabel &&
        event.altKey &&
        (event.key === "u" || event.key === "U")
      ) {
        event.preventDefault();
        toast.onAction?.();
        finish();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toast, finish]);

  const value = useMemo(
    () => ({ celebrate, showToast, showUndo }),
    [celebrate, showToast, showUndo],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Always mounted, holding only the current message, so leaving toasts are never re-read. */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {toast && !toast.silent ? toast.text : ""}
      </p>

      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] z-[81] flex justify-center px-4 lg:bottom-8"
      >
        <AnimatePresence mode="popLayout">
          {toast ? (
            <motion.div
              key={toast.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.lg, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.sm, scale: 0.98 }}
              transition={reduce ? { duration: motionTokens.duration.fast } : springs.snappy}
              className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border bg-ink-850 px-4 py-3 text-sm font-medium shadow-[0_18px_50px_-20px_rgba(0,0,0,0.8)] ${TONE_CLASS[toast.tone]}`}
              onPointerEnter={pause}
              onPointerLeave={resume}
              onFocus={pause}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  finish();
                }
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) resume();
              }}
            >
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${TONE_DOT[toast.tone]}`} />
              <span className="min-w-0 flex-1" aria-hidden="true">{toast.text}</span>
              {toast.actionLabel && toast.onAction ? (
                <button
                  type="button"
                  className="btn-ghost min-h-9 px-3 py-1 text-xs"
                  onClick={() => {
                    toast.onAction?.();
                    finish();
                  }}
                  aria-keyshortcuts="Alt+U"
                  title={`${toast.actionLabel} (Alt+U)`}
                >
                  {toast.actionLabel}
                </button>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}
