"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/client/theme";
import type { Me } from "@/lib/types";
import { LogOutIcon } from "@/components/icons";
import { CheersBell } from "@/components/shell/CheersBell";
import { NAV, NavGlyph, isActive } from "@/components/shell/nav";

export default function Shell({
  children,
  me,
  greeting,
}: {
  children: ReactNode;
  me: Me;
  greeting: string;
}) {
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
    } catch {
      // Either way, send the browser back through the gate.
    } finally {
      window.location.assign(new URL("/login", window.location.origin).href);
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
            <span className="hidden text-3xs font-semibold uppercase leading-tight tracking-[0.18em] text-faint xl:block">
              Samu + Sansu
              <br />
              vs The World
            </span>
          </Link>

          <span
            className="ml-2 hidden h-6 w-px bg-white/10 xl:block"
            aria-hidden="true"
          />

          <p className="min-w-0 flex-1 truncate text-xs font-medium text-white/60 sm:text-sm">
            {greeting}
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
                      : "text-white/60 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  <NavGlyph name={item.key} size={16} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <CheersBell me={me} />
            <button
              type="button"
              className="btn-icon"
              aria-label="Log out"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOutIcon size={18} />
            </button>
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
                  "relative flex flex-col items-center gap-1 py-2.5 text-2xs font-semibold transition",
                  active ? "text-white" : "text-white/60 hover:text-white",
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
