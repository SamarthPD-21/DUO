import type { Track } from "@/lib/types";
import { TrackSelect } from "@/components/ui";

export interface TaskDetails {
  trackId: number | null;
  estMinutes: string;
  priority: "1" | "2" | "3";
}

export const DEFAULT_DETAILS: TaskDetails = { trackId: null, estMinutes: "25", priority: "2" };

export function detailsPayload(details: TaskDetails) {
  const minutes = Number(details.estMinutes);
  return {
    trackId: details.trackId,
    estMinutes: minutes > 0 ? Math.round(minutes) : 25,
    priority: Number(details.priority) as 1 | 2 | 3,
  };
}

/** Track, minutes and priority: the optional details of a task, shown only on request. */
export function TaskFields({
  idPrefix,
  tracks,
  value,
  onChange,
}: {
  idPrefix: string;
  tracks: Track[];
  value: TaskDetails;
  onChange: (next: TaskDetails) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_auto] gap-2">
      <div className="min-w-0">
        <label htmlFor={`${idPrefix}-track`} className="field-label">Track</label>
        <TrackSelect
          id={`${idPrefix}-track`}
          value={value.trackId}
          onChange={(trackId) => onChange({ ...value, trackId })}
          tracks={tracks}
          className="min-w-0"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-minutes`} className="field-label">Minutes</label>
        <input
          id={`${idPrefix}-minutes`}
          type="number"
          inputMode="numeric"
          min={5}
          max={600}
          step={5}
          value={value.estMinutes}
          onChange={(event) => onChange({ ...value, estMinutes: event.target.value })}
          className="field tabular w-20"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-priority`} className="field-label">Priority</label>
        <select
          id={`${idPrefix}-priority`}
          value={value.priority}
          onChange={(event) => onChange({ ...value, priority: event.target.value as TaskDetails["priority"] })}
          className="field w-[6.5rem]"
        >
          <option value="1">Must do</option>
          <option value="2">Should</option>
          <option value="3">Could</option>
        </select>
      </div>
    </div>
  );
}
