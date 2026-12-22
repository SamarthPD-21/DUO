"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Me } from "@/shared/types";
import { cn } from "@/client/core/cn";
import { isIsoDate, todayIso } from "@/client/core/dates";
import { api } from "@/client/core/api";
import { hasOpenDrafts } from "@/client/core/drafts";
import { claimSignedInOwner, setSignedInOwner } from "@/client/core/identity";
import { AccountSheet } from "./AccountSheet";
import { Mark, NavLinks } from "./ShellNav";
import { TimerBanner } from "@/client/timer/TimerBanner";
import { TimerEffects } from "@/client/timer/TimerEffects";

const SKIP_LINK = cn(
  "sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50",
  "focus:rounded-[6px] focus:bg-paper focus:px-3 focus:py-2 focus:text-pine",
);
const SIDE_ACCOUNT = cn(
  "mt-auto flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 text-left text-[1rem] font-semibold text-ink",
  "hover:bg-[#F0EEE7]",
);
const TOP_ACCOUNT =
  "min-h-[44px] min-w-[44px] px-2 text-[1rem] font-semibold text-ink underline underline-offset-2";
// One column up to 1180px; above it each page lays out a centred 960px grid (560 + 32 + 368).
const MAIN = cn(
  "mx-auto w-full max-w-[680px] px-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+2rem)] pt-6",
  "sm:px-6 min-[900px]:pb-10 min-[900px]:pt-8 min-[1180px]:max-w-[1008px]",
);
const RAIL = cn(
  "hidden border-r border-rule px-4 py-6 min-[900px]:sticky min-[900px]:top-0 min-[900px]:flex",
  "min-[900px]:h-dvh min-[900px]:flex-col",
);
const BOTTOM_NAV = cn(
  "fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper pb-[var(--safe-bottom)]",
  "min-[900px]:hidden",
);

export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accountOpen, setAccountOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);
  const accountBtn = useRef<HTMLButtonElement>(null);
  const mobileBtn = useRef<HTMLButtonElement>(null);
  const rawDate = searchParams.get("date");
  const selectedDate = rawDate && isIsoDate(rawDate) ? rawDate : me.today;
  const query = selectedDate !== me.today ? `?date=${selectedDate}` : "";
  // Children load data from their own mount effects, which run before this shell's effects,
  // so the owner is named here, during render, for the header to be on the very first request.
  claimSignedInOwner(me.id);

  if (prevPath !== pathname) {
    setPrevPath(pathname);
    if (accountOpen) setAccountOpen(false);
  }

  useEffect(() => {
    const restore = () => {
      const target = window.matchMedia("(min-width: 900px)").matches ? accountBtn.current : mobileBtn.current;
      if (target?.isConnected) target.focus();
    };
    window.addEventListener("duo:restore-focus", restore);
    return () => window.removeEventListener("duo:restore-focus", restore);
  }, []);

  // Every request names who this tab is for. If someone else signed in since (in
  // another tab, or after this session expired), the server refuses and the tab
  // drops this person's private state and rebuilds for whoever is signed in now.
  useEffect(() => {
    setSignedInOwner(me.id);
    const check = () => {
      if (document.visibilityState === "visible") void api.me().catch(() => {});
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [me.id]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "visible") void api.sync(false).catch(() => {});
    };
    sync();
    const tick = window.setInterval(sync, 20 * 60 * 1000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  /** How far the server's clock runs ahead of this device's, which may be set wrong. */
  const ahead = useRef(0);
  useEffect(() => {
    ahead.current = me.now - Date.now();
  }, [me.now]);

  // Midnight rollover remounts the date-keyed page, so it waits while a sheet
  // is open or an inline draft is unsaved, then happens on the next check.
  useEffect(() => {
    if (rawDate) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      if (todayIso(Date.now() + ahead.current, me.timeZone) === me.today) return;
      if (hasOpenDrafts()) return;
      router.refresh();
    };
    const tick = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("duo:restore-focus", check);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("duo:restore-focus", check);
    };
  }, [rawDate, me.today, me.timeZone, router]);

  return (
    <div className="min-h-dvh min-[900px]:grid min-[900px]:grid-cols-[160px_1fr]">
      <a href="#main" className={SKIP_LINK}>
        Skip to content
      </a>

      <aside className={RAIL}>
        <Link href="/" className="px-3 no-underline" aria-label="DUO home">
          <span className="block text-[1.25rem] leading-[1.625rem] font-semibold tracking-tight text-ink">
            DUO
          </span>
          <Mark />
        </Link>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          <NavLinks pathname={pathname} query={query} />
        </nav>
        <button ref={accountBtn} type="button" className={SIDE_ACCOUNT} onClick={() => setAccountOpen(true)}>
          <span
            aria-hidden="true"
            className={cn(
              "inline-block h-2 w-2",
              me.id === "samu" ? "rounded-[1px] bg-samu" : "rounded-full bg-sansu",
            )}
          />
          {me.nickname}
        </button>
      </aside>

      <div className="min-w-0">
        {/* The rail carries the name and account on wide screens, so no empty strip is left there. */}
        <header className="sticky top-0 z-30 border-b border-rule bg-paper/95 backdrop-blur-[2px] min-[900px]:hidden">
          <div className="mx-auto flex h-14 max-w-[680px] items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="no-underline" aria-label="DUO home">
              <span className="block text-[1.25rem] leading-[1.625rem] font-semibold tracking-tight text-ink">
                DUO
              </span>
              <Mark />
            </Link>
            <button
              ref={mobileBtn}
              type="button"
              className={TOP_ACCOUNT}
              aria-label={`Account, ${me.nickname}`}
              onClick={() => setAccountOpen(true)}
            >
              {me.nickname}
            </button>
          </div>
        </header>

        <main id="main" className={MAIN}>
          {/* Today has its own quick timer in My list, so the banner only appears elsewhere. */}
          {pathname !== "/" ? <TimerBanner me={me} /> : null}
          <TimerEffects me={me} />
          {children}
        </main>

        <nav aria-label="Main" className={BOTTOM_NAV}>
          <div className="mx-auto grid h-[var(--nav-h)] max-w-[680px] grid-cols-3">
            <NavLinks pathname={pathname} query={query} />
          </div>
        </nav>
      </div>

      <AccountSheet me={me} open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
