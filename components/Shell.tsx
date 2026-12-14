"use client";

import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";
import type { Me } from "@/lib/types";
import { KeyIcon, LogOutIcon } from "@/components/icons";
import { ChangePasswordSheet } from "@/components/shell/ChangePasswordSheet";
import { CheersBell } from "@/components/shell/CheersBell";
import { NAV, NavGlyph, isActive } from "@/components/shell/nav";

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden="true" className="grid grid-cols-2 gap-[3px]">
        <span className="h-3 w-4 rounded-[3px] bg-samu" />
        <span className="h-3 w-4 rounded-[3px] bg-sansu" />
        <span className="col-span-2 h-3 rounded-[3px] bg-chalk/85" />
      </span>
      <span
        className="font-display text-lg font-extrabold tracking-tight text-chalk"
        style={{ fontVariationSettings: '"wdth" 85' }}
      >
        {compact ? "DUO" : "Samu & Sansu"}
      </span>
    </span>
  );
}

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
  const [passwordOpen, setPasswordOpen] = useState(false);
  const ownColor = me.id === "samu" ? "bg-samu" : "bg-sansu";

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

  const logout = (
    <button type="button" className="btn-icon" aria-label="Log out" onClick={handleLogout} disabled={loggingOut}>
      <LogOutIcon size={18} />
    </button>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <Link href="/" aria-label="DUO, today" className="px-2">
          <Wordmark />
        </Link>
        <p className="mt-2 px-2 text-sm text-faint">Two people against the world</p>
        <LayoutGroup id="rail">
          <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium",
                    "transition-colors duration-150",
                    active ? "text-chalk" : "text-muted hover:text-chalk",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="rail-active"
                      className="absolute inset-0 rounded-xl bg-surface-2"
                      transition={springs.snappy}
                    />
                  ) : null}
                  <span className="relative"><NavGlyph name={item.key} size={18} /></span>
                  <span className="relative">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>
        <div className="mt-auto flex items-center gap-2 border-t border-line px-2 pt-4">
          <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", ownColor)} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">Signed in as {me.nickname}</span>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* One header for every size: the wordmark only shows where the rail is hidden. */}
        <header className="sticky top-0 z-40 border-b border-line bg-night/90 backdrop-blur-md lg:border-b-0">
          <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-3 px-4 lg:max-w-5xl lg:px-10">
            <Link href="/" aria-label="DUO, today" className="shrink-0 lg:hidden">
              <Wordmark compact />
            </Link>
            <p className="min-w-0 flex-1 truncate text-sm text-muted">{greeting}</p>
            <CheersBell me={me} />
            <button type="button" className="btn-icon" aria-label="Change password"
              onClick={() => setPasswordOpen(true)} data-testid="change-password">
              <KeyIcon size={18} />
            </button>
            {logout}
          </div>
        </header>

        <main
          className={cn(
            "mx-auto w-full max-w-3xl flex-1 px-4 pt-5 lg:max-w-5xl lg:px-10 lg:pb-16 lg:pt-4",
            "pb-[calc(var(--tabbar-h)+var(--safe-bottom)+1.5rem)]",
          )}
        >
          {children}
        </main>

        {/* Phone tab bar */}
        <LayoutGroup id="tabs">
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink-950/95 pb-[var(--safe-bottom)] backdrop-blur-md lg:hidden"
          >
            <div className="mx-auto grid h-[var(--tabbar-h)] max-w-md grid-cols-5 px-1">
              {NAV.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium",
                      "transition-colors duration-150 active:scale-95",
                      active ? "text-chalk" : "text-faint",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="tab-active"
                        className="absolute inset-x-1.5 top-1.5 bottom-1.5 rounded-2xl bg-surface-2"
                        transition={springs.snappy}
                      />
                    ) : null}
                    <span className="relative"><NavGlyph name={item.key} size={20} /></span>
                    <span className="relative">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </LayoutGroup>
      </div>
      <ChangePasswordSheet open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
