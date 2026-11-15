"use client";

import { animate as animateValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { motionTokens } from "@/lib/client/motion";

/**
 * Counts from the number on screen to the new one instead of jumping.
 * Pass `animate={false}` while data is loading so a fresh load snaps instead of counting up.
 */
export function AnimatedNumber({
  value,
  suffix = "",
  className,
  animate = true,
}: {
  value: number;
  suffix?: string;
  className?: string;
  animate?: boolean;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const wasAnimating = useRef(animate);

  useEffect(() => {
    // The first value after loading finishes snaps too; only later changes count.
    const justLoaded = !wasAnimating.current;
    wasAnimating.current = animate;
    const from = shownRef.current;
    if (from === value) return;
    if (reduce || !animate || justLoaded) {
      shownRef.current = value;
      const frame = window.requestAnimationFrame(() => setShown(value));
      return () => window.cancelAnimationFrame(frame);
    }
    const controls = animateValue(from, value, {
      duration: motionTokens.duration.slow,
      ease: motionTokens.easing.smooth,
      onUpdate: (latest) => {
        shownRef.current = latest;
        setShown(latest);
      },
      onComplete: () => {
        shownRef.current = value;
      },
    });
    return () => controls.stop();
  }, [value, reduce, animate]);

  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {Math.round(shown)}
      {suffix}
    </span>
  );
}
