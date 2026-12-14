"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { MEMBERS } from "@/lib/client/theme";
import type { Cheer, Me } from "@/lib/types";
import { BellIcon, ChevronRightIcon, XIcon } from "@/components/icons";
import { CheerList } from "./CheerList";

/**
 * The cheers inbox. Kept as `cheer-bell` for the e2e contract even when the visible trigger moves
 * to the partner row; the mark-seen behaviour is intentionally unchanged.
 */
export function CheersBell({
  me,
  trigger,
}: {
  me: Me;
  trigger?: (props: { onClick: () => void; unread: number; label: string }) => ReactNode;
}) {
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
  const label = `Cheers${unseen > 0 ? `, ${unseen} unseen` : ""}`;

  return (
    <>
      {trigger ? (
        trigger({ onClick: () => setOpen(true), unread: unseen, label })
      ) : (
        <button
          type="button"
          className="btn-icon relative"
          aria-label={label}
          aria-haspopup="dialog"
          aria-controls="cheers-dialog"
          data-testid="cheer-bell"
          onClick={() => setOpen(true)}
        >
          <BellIcon size={18} />
          {unseen > 0 ? (
            <span
              className="absolute top-2 right-2 size-2.5 rounded-full bg-sansu ring-2 ring-night"
              aria-hidden="true"
            />
          ) : null}
        </button>
      )}

      <dialog
        id="cheers-dialog"
        ref={dialogRef}
        aria-label={`Cheers from ${partner}`}
        className="m-auto w-[calc(100vw-2rem)] max-w-sm rounded-[1.25rem] border border-line bg-ink-850 p-0 text-chalk shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] backdrop:bg-ink-950/70"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
      >
        <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-4">
          <div>
            <p className="font-display text-base font-semibold text-chalk">
              Cheers from {partner}
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            aria-label="Close cheers"
            onClick={() => setOpen(false)}
          >
            <XIcon size={15} />
          </button>
        </div>

        {markError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-xs text-[#ffc2ba]"
          >
            <span>{markError}</span>
            <button
              type="button"
              className="btn-ghost min-h-9 px-3 py-1 text-xs"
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
            <p role="alert" className="text-sm text-[#ffc2ba]">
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
          className="flex min-h-12 items-center justify-between border-t border-line px-4 text-sm font-medium text-chalk transition-colors duration-150 hover:bg-surface-2"
        >
          Send a cheer back
          <ChevronRightIcon size={14} />
        </Link>
      </dialog>
    </>
  );
}
