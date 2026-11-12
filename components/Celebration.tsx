"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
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

export interface Burst {
  id: number;
  particles: Particle[];
}

export interface Toast {
  id: number;
  text: string;
}

export function useCelebration() {
  const [burst, setBurst] = useState<Burst | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const celebrate = useCallback((message?: string) => {
    const id = Date.now();
    const particles: Particle[] = Array.from({ length: 28 }, (_, index) => ({
      id: index,
      left: 6 + Math.random() * 88,
      dx: Math.round((Math.random() - 0.5) * 220),
      rotate: Math.round(180 + Math.random() * 720),
      delay: Math.round(Math.random() * 220),
      duration: Math.round(1100 + Math.random() * 1100),
      size: 5 + Math.round(Math.random() * 6),
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    }));

    setBurst({ id, particles });
    setToast({ id, text: message ?? randomEncouragement() });

    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setBurst(null);
      setToast(null);
    }, 2800);
  }, []);

  return { burst, toast, celebrate };
}

export function CelebrationLayer({
  burst,
  toast,
}: {
  burst: Burst | null;
  toast: Toast | null;
}) {
  return (
    <>
      {burst ? (
        <div
          className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
          aria-hidden="true"
        >
          {burst.particles.map((particle) => (
            <span
              key={`${burst.id}-${particle.id}`}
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

      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[81] flex justify-center px-4 sm:bottom-8">
        {toast ? (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="animate-pop flex max-w-md items-center gap-3 rounded-2xl border border-amber-300/25 bg-ink-850/95 px-4 py-3 text-sm font-medium text-white shadow-[0_24px_80px_-20px_rgba(245,158,11,0.45)] backdrop-blur-xl"
          >
            <span className="text-lg" aria-hidden="true">
              ✨
            </span>
            <span>{toast.text}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}
