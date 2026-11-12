"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { timeAgo } from "@/lib/client/date";
import { getGreeting, type Greeting } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks";
import { MEMBERS, cn } from "@/lib/client/theme";
import type { Cheer, Me } from "@/lib/types";
import {
  BellIcon,
  CalendarIcon,
  ChevronRightIcon,
  LogOutIcon,
  SunIcon,
  TargetIcon,
  UsersIcon,
  XIcon,
} from "@/components/icons";

type NavKey = "today" | "duo" | "goals" | "deadlines";

const NAV: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "today", href: "/", label: "Today" },
  { key: "duo", href: "/duo", label: "Duo" },
  { key: "goals", href: "/goals", label: "Goals" },
  { key: "deadlines", href: "/deadlines", label: "Deadlines" },
];

function NavGlyph({ name, size = 18 }: { name: NavKey; size?: number }) {
  if (name === "today") return <SunIcon size={size} />;
  if (name === "duo") return <UsersIcon size={size} />;
  if (name === "goals") return <TargetIcon size={size} />;
  return <CalendarIcon size={size} />;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function CheerList({ cheers }: { cheers: Cheer[] }) {
  if (cheers.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-2xl" aria-hidden="true">
          💌
        </p>
        <p className="mt-2 text-sm font-medium text-white">No cheers yet.</p>
        <p className="mt-1 text-xs text-muted">
          Send the first one from the Duo page. It costs nothing, it lands hard.
        </p>
      </div>
    );
  }

  return (
    <ul className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto">
      {cheers.map((cheer) => {
        const sender = MEMBERS[cheer.fromUser];
        return (
          <li key={cheer.id} className="flex gap-3 px-4 py-3">
            <span
              className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-ink-950"
              style={{ backgroundColor: sender.accent }}
              aria-hidden="true"
            >
              {sender.nickname.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">
                {sender.nickname}
                <span className="ml-2 font-normal text-white/35">
                  {timeAgo(cheer.createdAt)}
                </span>
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-soft">
                {cheer.message}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useApi<Me>("me", () => api.getMe());
  const cheers = useApi<Cheer[]>("cheers", () => api.getCheers());
  const cheerData = cheers.data;
  const reloadCheers = cheers.reload;
  const [openCheer, setOpenCheer] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [greeting, setGreeting] = useState<Greeting | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setGreeting(getGreeting()), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!openCheer) return;
    const pending = (cheerData ?? []).filter((cheer) => !cheer.seen);
    if (pending.length === 0) return;
    let alive = true;
    void Promise.all(
      pending.map((cheer) => api.markCheerSeen(cheer.id).catch(() => null)),
    ).then(() => {
      if (alive) reloadCheers();
    });
    return () => {
      alive = false;
    };
  }, [openCheer, cheerData, reloadCheers]);

  const unseen = (cheerData ?? []).filter((cheer) => !cheer.seen).length;
  const nickname = me.data?.nickname;
  const greetingText = greeting
    ? `${greeting.label}${nickname ? `, ${nickname}` : ""} ${greeting.emoji}`
    : "Welcome back ✨";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
    } catch {
      // Either way, send the browser back through the gate.
    } finally {
      // Full navigation guarantees the proxy sees the cleared cookie.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-900/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5"
            aria-label="DUO — Today"
          >
            <span className="font-display text-xl font-bold tracking-[0.24em] text-gradient-team">
              DUO
            </span>
            <span className="hidden text-[0.58rem] font-semibold uppercase leading-tight tracking-[0.18em] text-white/35 xl:block">
              Samu + Sansu
              <br />
              vs The World
            </span>
          </Link>

          <span className="ml-2 hidden h-6 w-px bg-white/10 xl:block" aria-hidden="true" />

          <p className="min-w-0 flex-1 truncate text-xs font-medium text-white/55 sm:text-sm">
            {greetingText}
          </p>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition",
                    active
                      ? "bg-white/[0.08] text-white shadow-[0_1px_0_0_rgba(255,255,255,0.06)_inset]"
                      : "text-white/55 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  <NavGlyph name={item.key} size={16} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              className="btn-icon relative"
              aria-label={`Cheers${unseen > 0 ? `, ${unseen} unseen` : ""}`}
              aria-expanded={openCheer}
              aria-haspopup="dialog"
              onClick={() => setOpenCheer((value) => !value)}
            >
              <BellIcon size={18} />
              {unseen > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-gradient-to-br from-rose-400 to-violet-500 text-[0.55rem] font-bold text-white">
                  {unseen > 9 ? "9+" : unseen}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              className="btn-icon"
              aria-label="Log out"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOutIcon size={18} />
            </button>

            {openCheer ? (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-40 cursor-default"
                  aria-label="Close cheers"
                  onClick={() => setOpenCheer(false)}
                />
                <div
                  role="dialog"
                  aria-label="Cheers"
                  className="animate-pop absolute right-0 top-11 z-50 w-[19rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/10 bg-ink-850/95 shadow-2xl backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                    <div>
                      <p className="font-display text-sm font-semibold text-white">
                        Cheers from {me.data ? MEMBERS[me.data.partner.id].nickname : "your partner"}
                      </p>
                      <p className="text-[0.7rem] text-muted">Little proof you&apos;re not alone.</p>
                    </div>
                    <button
                      type="button"
                      className="btn-icon size-8"
                      aria-label="Close cheers"
                      onClick={() => setOpenCheer(false)}
                    >
                      <XIcon size={15} />
                    </button>
                  </div>
                  {cheers.loading && !cheerData ? (
                    <div className="space-y-3 p-4">
                      <div className="skeleton h-10 w-full" />
                      <div className="skeleton h-14 w-full" />
                    </div>
                  ) : (
                    <CheerList cheers={cheerData ?? []} />
                  )}
                  <Link
                    href="/duo"
                    onClick={() => setOpenCheer(false)}
                    className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3 text-xs font-semibold text-violet-200 transition hover:bg-white/[0.05]"
                  >
                    Send a cheer back
                    <ChevronRightIcon size={14} />
                  </Link>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-14 md:pt-8">
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-ink-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[0.65rem] font-semibold transition",
                  active ? "text-white" : "text-white/45 hover:text-white/80",
                )}
              >
                {active ? (
                  <span
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-amber-300 via-rose-400 to-violet-400"
                    aria-hidden="true"
                  />
                ) : null}
                <NavGlyph name={item.key} size={19} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
