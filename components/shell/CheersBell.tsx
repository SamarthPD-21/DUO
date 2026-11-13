"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { MEMBERS } from "@/lib/client/theme";
import type { Cheer, Me } from "@/lib/types";
import { BellIcon, ChevronRightIcon, XIcon } from "@/components/icons";
import { CheerList } from "./CheerList";

export function CheersBell({ me }: { me: Me }) {
  const cheers = useApi<Cheer[]>("cheers", () => api.getCheers());
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const markedRef = useRef<Set<number>>(new Set());
  const failedRef = useRef<Set<number>>(new Set());
  const [markError, setMarkError] = useState<string | null>(null);

  const cheerData = cheers.data;
  const reload = cheers.reload;

  useEffect(() => {
    const refresh = () => reload();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      if (!dialog.open) dialog.showModal();
    } else {
      if (dialog.open) dialog.close();
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const unseen = (cheerData ?? []).filter(
      (cheer) => !cheer.seen && !markedRef.current.has(cheer.id),
    );
    if (unseen.length === 0) return;
    for (const cheer of unseen) markedRef.current.add(cheer.id);

    let changed = false;
    let failed = false;
    void (async () => {
      await Promise.all(
        unseen.map(async (cheer) => {
          try {
            await api.markCheerSeen(cheer.id);
            changed = true;
          } catch {
            failed = true;
            failedRef.current.add(cheer.id);
          }
        }),
      );
      if (changed) reload();
      if (failed) {
        setMarkError("Some cheers could not be marked as read.");
      }
    })();
  }, [open, cheerData, reload]);

  async function retryMarked() {
    const ids = [...failedRef.current];
    if (ids.length === 0) return;
    setMarkError(null);
    let failed = false;
    await Promise.all(
      ids.map(async (id) => {
        try {
          await api.markCheerSeen(id);
          failedRef.current.delete(id);
        } catch {
          failed = true;
        }
      }),
    );
    if (failed) setMarkError("Some cheers could not be marked as read.");
    else reload();
  }

  const unseen = (cheerData ?? []).filter((cheer) => !cheer.seen).length;
  const partner = MEMBERS[me.partner.id].nickname;

  return (
    <>
      <button
        type="button"
        className="btn-icon relative"
        aria-label={`Cheers${unseen > 0 ? `, ${unseen} unseen` : ""}`}
        aria-haspopup="dialog"
        aria-controls="cheers-dialog"
        data-testid="cheer-bell"
        onClick={() => setOpen(true)}
      >
        <BellIcon size={18} />
        {unseen > 0 ? (
          <span
            className="absolute -right-0.5 -top-0.5 grid size-[1.125rem] place-items-center rounded-full bg-gradient-to-br from-rose-400 to-violet-500 text-3xs font-bold text-white"
            aria-hidden="true"
          >
            {unseen > 9 ? "9+" : unseen}
          </span>
        ) : null}
      </button>

      <dialog
        id="cheers-dialog"
        ref={dialogRef}
        aria-label={`Cheers from ${partner}`}
        className="m-auto w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-white/10 bg-ink-850/95 p-0 text-mist shadow-2xl backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div>
            <p className="font-display text-sm font-semibold text-white">
              Cheers from {partner}
            </p>
            <p className="text-2xs text-muted">Little proof you&apos;re not alone.</p>
          </div>
          <button
            type="button"
            className="btn-icon size-8"
            aria-label="Close cheers"
            onClick={() => setOpen(false)}
          >
            <XIcon size={15} />
          </button>
        </div>

        {markError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2 text-xs text-rose-200/80"
          >
            <span>{markError}</span>
            <button
              type="button"
              className="btn-ghost px-2.5 py-1 text-xs"
              onClick={() => void retryMarked()}
            >
              Retry
            </button>
          </div>
        ) : null}

        {cheers.loading && !cheerData ? (
          <div className="space-y-3 p-4">
            <div className="skeleton h-10 w-full" />
            <div className="skeleton h-14 w-full" />
          </div>
        ) : cheers.error && !cheerData ? (
          <div className="space-y-3 px-4 py-6 text-center">
            <p role="alert" className="text-sm text-rose-200">
              {cheers.error}
            </p>
            <button type="button" className="btn-ghost text-xs" onClick={reload}>
              Retry
            </button>
          </div>
        ) : (
          <CheerList cheers={cheerData ?? []} />
        )}

        <Link
          href="/duo"
          onClick={() => setOpen(false)}
          className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3 text-xs font-semibold text-violet-200 transition hover:bg-white/[0.05]"
        >
          Send a cheer back
          <ChevronRightIcon size={14} />
        </Link>
      </dialog>
    </>
  );
}
