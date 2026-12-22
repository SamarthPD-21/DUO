"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Day, Practice } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";
import { SolvePicker } from "./SolvePicker";
import { SettingsSheet } from "./SettingsSheet";

/** Loads current handles only when someone asks to connect one, then opens Practice's settings sheet. */
function HandleSettings({
  date,
  onClose,
  onSaved,
}: {
  date: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [data, setData] = useState<Practice | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    api.practice(date, ac.signal).then(setData, (err: unknown) => {
      if (!isAbort(err)) setError("Couldn’t load handle settings. Try again.");
    });
    return () => ac.abort();
  }, [date]);

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}{" "}
        <button type="button" className="btn-link" onClick={onClose}>
          Dismiss
        </button>
      </p>
    );
  }
  if (!data)
    return (
      <p className="meta" role="status">
        Loading handle settings…
      </p>
    );
  return (
    <SettingsSheet
      open
      onClose={onClose}
      judges={data.judges}
      target={data.members[data.me.id].target}
      onSaved={onSaved}
    />
  );
}

export function PracticeRow({ day, onSaved }: { day: Day; onSaved: () => Promise<void> }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const mine = day.members[day.me.id];
  const isFuture = day.date > day.me.today;
  const isPast = day.date < day.me.today;
  const href = `/practice?date=${day.date}`;
  const partner = day.me.partner;
  const label = isFuture
    ? "Planning only"
    : isPast
      ? `${mine.solved} solved · current target ${mine.target}`
      : `${mine.solved} of ${mine.target} solved · ${partner.nickname} ${day.members[partner.id].solved}`;

  return (
    <div className="flex min-h-[44px] items-center justify-between gap-4">
      <Link href={href} className="min-w-0 py-1 leading-6 text-ink no-underline hover:underline">
        <span className="block font-semibold">Practice</span>
        <span className="meta block">{label}</span>
      </Link>
      {!isFuture ? (
        <span className="shrink-0 [&_details>div]:left-auto [&_details>div]:right-0">
          <SolvePicker variant="link" connected={day.connected} onConnect={() => setSettingsOpen(true)} />
        </span>
      ) : null}
      {settingsOpen ? (
        <HandleSettings
          date={day.date}
          onClose={() => setSettingsOpen(false)}
          onSaved={async () => {
            await onSaved();
          }}
        />
      ) : null}
    </div>
  );
}
