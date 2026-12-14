"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { MEMBERS } from "@/lib/client/theme";
import type { Me } from "@/lib/types";
import { KeyIcon, LogOutIcon } from "@/components/icons";
import { Sheet } from "@/components/ui/Sheet";
import { ChangePasswordSheet } from "./ChangePasswordSheet";

const ROW =
  "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-chalk transition-colors duration-150 hover:bg-surface-2 disabled:opacity-60";

/** One avatar button for the rare account actions: change password and log out. */
export function AccountMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const theme = MEMBERS[me.id];

  async function logout() {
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
    <>
      <button
        type="button"
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-1.5"
        aria-label={`Account, signed in as ${me.nickname}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        data-testid="account-menu"
      >
        <span className="hidden text-sm font-medium text-soft sm:block">{me.nickname}</span>
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full font-display text-sm font-bold text-night"
          style={{ backgroundColor: theme.accent }}
        >
          {me.nickname.slice(0, 1).toUpperCase()}
        </span>
      </button>

      <Sheet open={open} title={me.nickname} onClose={() => setOpen(false)}>
        <div className="-mx-3 space-y-1">
          <button
            type="button"
            className={ROW}
            data-testid="change-password"
            onClick={() => {
              setOpen(false);
              setPasswordOpen(true);
            }}
          >
            <KeyIcon size={18} />
            Change password
          </button>
          <button type="button" className={ROW} onClick={() => void logout()} disabled={loggingOut}>
            <LogOutIcon size={18} />
            {loggingOut ? "Logging out" : "Log out"}
          </button>
        </div>
      </Sheet>
      <ChangePasswordSheet open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
}
