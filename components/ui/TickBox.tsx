"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Ref } from "react";
import { useLayoutEffect, useRef } from "react";
import { haptic, motionTokens, springs } from "@/lib/client/motion";
import { sparkBurst } from "@/lib/client/celebrate";
import { cn } from "@/lib/client/theme";

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/**
 * A real checkbox (keyboard, forms and screen readers work as usual) drawn as a rounded square
 * whose tick strokes itself in. Ticking it fires a small burst in the owner's colour.
 *
 * Name it with a visible `<label htmlFor={id}>`; `label` is only for boxes without one.
 * While `busy`, it ignores input but stays focusable, and it keeps focus if its row moves.
 */
export function TickBox({
  id,
  checked,
  busy = false,
  label,
  color,
  onChange,
  inputRef,
  testId,
}: {
  id: string;
  checked: boolean;
  busy?: boolean;
  label?: string;
  color: string;
  onChange: (next: boolean) => void;
  inputRef?: Ref<HTMLInputElement>;
  testId?: string;
}) {
  const reduce = useReducedMotion();
  const element = useRef<HTMLInputElement | null>(null);
  const keepFocus = useRef(false);

  // Re-sorting a list can move this row in the DOM, which drops focus; put it back.
  useLayoutEffect(() => {
    const input = element.current;
    if (!keepFocus.current || !input) return;
    keepFocus.current = false;
    if (document.activeElement !== input) input.focus({ preventScroll: true });
  }, [checked]);

  return (
    <span className="relative inline-flex size-11 shrink-0 items-center justify-center">
      <input
        ref={(node) => {
          element.current = node;
          assignRef(inputRef, node);
        }}
        id={id}
        type="checkbox"
        checked={checked}
        aria-disabled={busy || undefined}
        aria-label={label}
        data-testid={testId}
        className="peer absolute inset-0 z-10 cursor-pointer opacity-0 aria-disabled:cursor-wait"
        onChange={(event) => {
          if (busy) return;
          keepFocus.current = document.activeElement === event.currentTarget;
          const next = event.target.checked;
          if (next) {
            const rect = event.currentTarget.getBoundingClientRect();
            sparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, color);
            haptic("success");
          } else {
            haptic("tap");
          }
          onChange(next);
        }}
      />
      <motion.span
        aria-hidden="true"
        className={cn(
          "flex size-6 items-center justify-center rounded-[7px] border-2",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-team",
          checked ? "border-transparent" : "border-line-control peer-hover:border-faint",
        )}
        style={{ backgroundColor: checked ? color : "transparent" }}
        initial={false}
        animate={reduce ? undefined : { scale: checked ? [1, 0.82, 1.12, 1] : 1 }}
        transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none">
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="#12151f"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={reduce ? { duration: 0 } : { ...springs.snappy, delay: checked ? 0.05 : 0 }}
          />
        </svg>
      </motion.span>
    </span>
  );
}
