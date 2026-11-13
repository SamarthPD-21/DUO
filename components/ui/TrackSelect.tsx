import type { Track } from "@/lib/types";
import { cn } from "@/lib/client/theme";

export function TrackSelect({
  id,
  value,
  onChange,
  tracks,
  includeNone = true,
  noneLabel = "No track",
  className,
  label,
}: {
  id?: string;
  value: number | null;
  onChange: (trackId: number | null) => void;
  tracks: Track[];
  includeNone?: boolean;
  noneLabel?: string;
  className?: string;
  label?: string;
}) {
  return (
    <select
      id={id}
      className={cn("field", className)}
      value={value === null ? "" : String(value)}
      onChange={(event) =>
        onChange(event.target.value === "" ? null : Number(event.target.value))
      }
      aria-label={label}
    >
      {includeNone ? <option value="">{noneLabel}</option> : null}
      {tracks.map((track) => (
        <option key={track.id} value={track.id}>
          {track.emoji} {track.name}
        </option>
      ))}
    </select>
  );
}
