"use client";

import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { motionTokens, springs } from "@/lib/client/motion";
import { XIcon } from "@/components/icons";
import { ConfirmDialog } from "./ConfirmDialog";

const FIRST_FIELD = "[data-autofocus], input:not([type=hidden]):not([readonly]), textarea, select";

/**
 * A modal that rises from the bottom on phones (drag down to close) and sits centred on wider screens.
 * Built on <dialog>, so focus trapping, Escape and the backdrop come from the browser.
 * Opening focuses the first field. With `dirty`, closing asks before discarding the edits.
 */
export function Sheet({
  open,
  title,
  onClose,
  dirty = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  dirty?: boolean;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const y = useMotionValue(0);
  const drag = useDragControls();
  const reduce = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      y.set(0);
      dialog.showModal();
      dialog.querySelector<HTMLElement>(FIRST_FIELD)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [open, y]);

  function dismiss(force = false) {
    if (dirty && !force) {
      y.set(0);
      setConfirming(true);
      return;
    }
    if (reduce) {
      onClose();
      return;
    }
    void animate(y, 600, { duration: motionTokens.duration.fast, ease: motionTokens.easing.sharp }).then(onClose);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-chalk backdrop:bg-ink-950/70 sm:m-auto sm:h-fit sm:max-h-[85dvh] sm:max-w-lg"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClose={() => {
        // The browser can close the dialog itself (e.g. a repeated Escape); keep state in step.
        if (open) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) dismiss();
      }}
    >
      {open ? (
        <div className="pointer-events-none flex h-full items-end sm:items-center">
          <motion.div
            className="pointer-events-auto w-full rounded-t-[1.75rem] border border-b-0 border-line bg-ink-850 pb-[calc(var(--safe-bottom)+1rem)] sm:rounded-[1.5rem] sm:border-b sm:pb-0"
            style={{ y }}
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            transition={reduce ? { duration: motionTokens.duration.fast } : springs.sheet}
            drag={reduce ? false : "y"}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) dismiss();
              else void animate(y, 0, springs.sheet);
            }}
          >
            <div
              className="flex cursor-grab touch-none justify-center pt-3 pb-1 active:cursor-grabbing sm:hidden"
              onPointerDown={(event) => drag.start(event)}
              aria-hidden="true"
            >
              <span className="h-1.5 w-10 rounded-full bg-line-strong" />
            </div>
            <div className="flex items-center justify-between gap-3 px-5 pt-2 sm:px-6 sm:pt-5">
              <h2 id={titleId} className="font-display text-lg font-semibold">{title}</h2>
              <button type="button" className="btn-icon -mr-2" aria-label="Close" onClick={() => dismiss()}>
                <XIcon size={18} />
              </button>
            </div>
            <div className="max-h-[75dvh] overflow-y-auto px-5 pt-3 pb-4 sm:px-6 sm:pb-6">{children}</div>
          </motion.div>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirming}
        title="Discard your changes?"
        description="What you typed here has not been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setConfirming(false);
          dismiss(true);
        }}
        onCancel={() => setConfirming(false)}
      />
    </dialog>
  );
}
