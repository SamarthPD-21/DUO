"use client";

import type { Day } from "@/shared/types";
import { disableNotifications, enableNotifications, setSound, useAlertPrefs } from "./alerts";

/** This day's focus so far, from the data Today already has. */
export function FocusTally({ day }: { day: Day }) {
  const minutes = day.members[day.me.id].focusMinutes;
  const sessions = day.focus.filter((f) => f.userId === day.me.id).length;
  const when = day.date === day.me.today ? "Today" : "This day";
  return (
    <p className="meta" data-focus-tally="">
      {when}: <span className="font-semibold text-ink">{minutes} min</span> focused
      {" · "}
      {sessions} {sessions === 1 ? "session" : "sessions"}
    </p>
  );
}

/** Chime and notification choices. Permission is only ever asked from the button. */
export function FocusAlertControls({ day }: { day: Day }) {
  const owner = day.me.id;
  const prefs = useAlertPrefs(owner);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <button
        type="button"
        className="btn-link"
        aria-pressed={prefs.sound}
        aria-label="Chime"
        onClick={() => setSound(owner, !prefs.sound)}
      >
        {prefs.sound ? "Chime on" : "Chime off"}
      </button>
      {prefs.notify === "off" ? (
        <button type="button" className="btn-link" onClick={() => void enableNotifications(owner)}>
          Notify me when done
        </button>
      ) : null}
      {prefs.notify === "on" ? (
        <span className="meta">
          Notifications on{" "}
          <button type="button" className="btn-link" onClick={() => disableNotifications(owner)}>
            Turn off
          </button>
        </span>
      ) : null}
      {prefs.notify === "denied" ? (
        <span className="meta">Notifications are blocked in this browser.</span>
      ) : null}
    </div>
  );
}
