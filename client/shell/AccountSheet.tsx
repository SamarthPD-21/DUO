"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Me } from "@/shared/types";
import { api } from "@/client/core/api";
import { clearOwnedStorage } from "@/client/timer/timerState";
import { Sheet } from "@/client/ui/Sheet";
import { PasswordChange } from "./PasswordChange";
import { TrackManager } from "./TrackManager";

export function AccountSheet({ me, open, onClose }: { me: Me; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Account" onClose={onClose}>
      <div className="space-y-6">
        <div>
          <p className="meta">Signed in as</p>
          <p className="mt-1 text-[1.0625rem] leading-6 font-semibold text-ink">{me.name}</p>
          <p className="meta">{me.nickname}</p>
        </div>
        <hr className="rule" />
        <TrackManager />
        <hr className="rule" />
        <PasswordChange />
        <hr className="rule" />
        <SignOut />
      </div>
    </Sheet>
  );
}

function SignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await api.logout();
      clearOwnedStorage();
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Couldn’t sign out. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="sheet-actions">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => void signOut()}>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
