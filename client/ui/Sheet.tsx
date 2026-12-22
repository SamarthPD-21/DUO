"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import { useCalmMotion } from "@/client/core/motion";
import { cn } from "@/client/core/cn";
import { registerDialogSession } from "./dialogStack";

const DIALOG = cn(
  "m-0 h-dvh max-h-dvh w-full max-w-full bg-transparent p-0 backdrop:bg-[#232C28]/28",
  "sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-[680px]",
);
const PANEL = cn(
  "flex w-full max-h-[90dvh] flex-col overflow-hidden rounded-t-[16px] border border-rule bg-paper",
  "pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-[16px] sm:pb-0",
);
const BODY =
  "min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 [--sheet-pad:1rem] sm:[--sheet-pad:1.5rem]";

/**
 * A modal sheet. While `busy` (a write is in flight) every way of closing it is
 * refused, so a late response can never land in a sheet opened after this one.
 */
export function Sheet({
  open,
  title,
  onClose,
  busy = false,
  variant = "sheet",
  titleIcon,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  busy?: boolean;
  variant?: "sheet" | "drawer";
  titleIcon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  const { reduced } = useCalmMotion();
  const drawer = variant === "drawer";
  const panel = drawer ? "flex h-full flex-col overflow-hidden" : PANEL;
  const animation = reduced ? "" : "motion-safe:animate-[sheet-in_180ms_ease-out]";

  useEffect(() => {
    onCloseRef.current = onClose;
    busyRef.current = busy;
  }, [onClose, busy]);

  const requestClose = useCallback(() => {
    if (!busyRef.current) onCloseRef.current();
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;

    const release = registerDialogSession(requestClose);
    if (!dialog.open) dialog.showModal();

    const first = dialog.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, button");
    const initialFocus = document.activeElement;
    // showModal usually focuses the first control. If it did not, avoid moving
    // focus after the person has already started using the sheet.
    const focusTimer =
      first && first !== initialFocus
        ? window.setTimeout(
            () => {
              if (document.activeElement === initialFocus) first.focus();
            },
            reduced ? 0 : 30,
          )
        : undefined;

    return () => {
      window.clearTimeout(focusTimer);
      if (dialog.open) dialog.close();
      release();
    };
  }, [open, reduced, requestClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      requestClose();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, [requestClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={
        drawer
          ? "m-0 ml-auto h-dvh max-h-dvh w-full max-w-full bg-paper p-0 backdrop:bg-ink/25 md:w-[28rem]"
          : DIALOG
      }
      onClick={(e) => {
        if (e.target === ref.current) requestClose();
      }}
    >
      {open ? (
        <div className={drawer ? "h-full" : "flex min-h-full items-end sm:items-center"}>
          <div className={`${panel} ${animation}`}>
            <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6">
              <h2
                id={titleId}
                className="flex items-center gap-2 text-[1.25rem] leading-[1.625rem] font-semibold text-ink"
              >
                {titleIcon}
                {title}
              </h2>
              <button
                type="button"
                className="btn-ghost min-w-[44px] px-2"
                aria-label={drawer ? "Back" : "Close"}
                disabled={busy}
                onClick={requestClose}
              >
                {drawer ? "Back" : "Close"}
              </button>
            </div>
            <div className={drawer ? "flex min-h-0 flex-1 flex-col px-4 py-4 sm:px-6" : BODY}>{children}</div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
