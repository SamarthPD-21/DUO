"use client";

import { useEffect, useId, useRef } from "react";
import { cn } from "@/client/core/cn";
import { registerDialogSession } from "./dialogStack";

const DIALOG = cn(
  "m-auto w-[calc(100vw-2rem)] max-w-md rounded-[16px] border border-rule bg-paper p-0 text-ink",
  "backdrop:bg-[#232C28]/28",
);
const DANGER_BUTTON = "btn-primary !bg-clay !border-clay hover:!bg-[#7f3529]";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  const id = useId();
  const descId = `${id}-desc`;

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    const release = registerDialogSession(() => onCancelRef.current());
    if (!d.open) d.showModal();
    const timer = window.setTimeout(() => cancelRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      if (d.open) d.close();
      release();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={descId}
      className={DIALOG}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
    >
      <div className="p-5">
        <h2 id={id} className="text-[1.25rem] leading-[1.625rem] font-semibold">
          {title}
        </h2>
        <p id={descId} className="mt-2 text-[0.875rem] leading-[1.25rem] text-graphite">
          {description}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={cancelRef} type="button" className="btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={danger ? DANGER_BUTTON : "btn-primary"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
