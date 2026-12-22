"use client";

import type { Day } from "@/shared/types";
import { formatLongDate } from "@/client/core/dates";
import { Sheet } from "@/client/ui/Sheet";

function PartnerSummary({ day }: { day: Day }) {
  const partner = day.members[day.me.partner.id];
  return (
    <>
      <div>
        <p className="meta">Intention</p>
        <p className="mt-1 text-[1rem] text-ink">{partner.mission || "No intention set."}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 text-[0.9375rem]">
        <p>
          <span className="meta block">Tasks done</span>
          {partner.tasks.filter((t) => t.done).length}
        </p>
        <p>
          <span className="meta block">Focus</span>
          {partner.focusMinutes} min
        </p>
        <p>
          <span className="meta block">Practice</span>
          {partner.solved} of {partner.target}
        </p>
        <p>
          <span className="meta block">Check-in</span>
          {partner.checkedIn ? "Done" : "Not yet"}
        </p>
      </div>
      <div>
        <p className="meta mb-1">Tasks</p>
        {partner.tasks.length === 0 ? (
          <p className="text-[0.875rem] text-graphite">No tasks.</p>
        ) : (
          <ul>
            {partner.tasks.map((t) => (
              <li key={t.id} className="py-1 text-[0.9375rem] text-ink">
                <span aria-hidden="true">{t.done ? "✓ " : "○ "}</span>
                <span className="sr-only">{t.done ? "Done: " : "Open: "}</span>
                {t.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function PartnerSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  const name = day.me.partner.nickname;
  const title = day.date === day.me.today ? `${name} today` : `${name} · ${formatLongDate(day.date)}`;

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <PartnerSummary day={day} />
      </div>
    </Sheet>
  );
}
