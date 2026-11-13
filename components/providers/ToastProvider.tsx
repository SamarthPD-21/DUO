"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { randomEncouragement } from "@/lib/client/theme";

const CONFETTI_COLORS = [
  "#f59e0b",
  "#fbbf24",
  "#f43f5e",
  "#fb7185",
  "#8b5cf6",
  "#a78bfa",
  "#34d399",
];

const UNDO_DURATION = 12_000;

interface Particle {
  id: number;
  left: number;
  dx: number;
  rotate: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
}

interface Toast {
  id: number;
  text: string;
  tone: "celebrate" | "status" | "error";
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastOptions {
  tone?: Toast["tone"];
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

interface ToastApi {
  celebrate: (message?: string) => void;
  showToast: (text: string, options?: ToastOptions) => void;
  showUndo: (text: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_CLASS: Record<Toast["tone"], string> = {
  celebrate:
    "border-amber-300/25 bg-ink-850/95 text-white shadow-[0_24px_80px_-20px_rgba(245,158,11,0.45)]",
  status: "border-white/15 bg-ink-850/95 text-soft",
  error: "border-rose-400/30 bg-ink-850/95 text-rose-100",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [particles, setParticles] = useState<Particle[] | null>(null);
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
    setParticles(null);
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
    (message?: string) => {
      const burst: Particle[] = Array.from({ length: 28 }, (_, index) => ({
        id: index,
        left: 6 + Math.random() * 88,
        dx: Math.round((Math.random() - 0.5) * 220),
        rotate: Math.round(180 + Math.random() * 720),
        delay: Math.round(Math.random() * 220),
        duration: Math.round(1100 + Math.random() * 1100),
        size: 5 + Math.round(Math.random() * 6),
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
      }));
      setParticles(burst);
      showToast(message ?? randomEncouragement(), {
        tone: "celebrate",
        duration: 2800,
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

      {particles ? (
        <div
          className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
          aria-hidden="true"
        >
          {particles.map((particle) => (
            <span
              key={`${toast?.id ?? 0}-${particle.id}`}
              className="duo-confetti"
              style={
                {
                  left: `${particle.left}%`,
                  width: particle.size,
                  height: particle.size + 2,
                  backgroundColor: particle.color,
                  animationDelay: `${particle.delay}ms`,
                  animationDuration: `${particle.duration}ms`,
                  "--duo-dx": `${particle.dx}px`,
                  "--duo-rotate": `${particle.rotate}deg`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      <div
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[81] flex justify-center px-4 sm:bottom-8"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {toast ? (
          <div
            key={toast.id}
            className={`animate-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl ${TONE_CLASS[toast.tone]}`}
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
            <span className="text-lg" aria-hidden="true">
              {toast.tone === "celebrate" ? "✨" : toast.tone === "error" ? "⚠️" : "•"}
            </span>
            <span className="min-w-0 flex-1">{toast.text}</span>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                className="btn-ghost px-2.5 py-1 text-xs"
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
          </div>
        ) : null}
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
