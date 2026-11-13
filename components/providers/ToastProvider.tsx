"use client";

import type { CSSProperties, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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
  dismiss: () => void;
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
  const nextId = useRef(0);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const dismiss = useCallback(() => {
    setToast(null);
    setParticles(null);
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const showToast = useCallback(
    (text: string, options: ToastOptions = {}) => {
      const id = nextId.current++;
      setToast({
        id,
        text,
        tone: options.tone ?? "status",
        actionLabel: options.actionLabel,
        onAction: options.onAction,
      });
      if (timer.current !== null) window.clearTimeout(timer.current);
      const duration = options.duration ?? (options.actionLabel ? 6000 : 4000);
      timer.current = window.setTimeout(() => {
        setToast(null);
        setParticles(null);
      }, duration);
    },
    [],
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
        duration: 6000,
      });
    },
    [showToast],
  );

  return (
    <ToastContext.Provider value={{ celebrate, showToast, showUndo, dismiss }}>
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
                  dismiss();
                }}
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
