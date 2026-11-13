import { hexToRgba, TEAM_COLOR } from "@/lib/client/theme";

export function GroupHeader({
  emoji,
  label,
  count,
  color,
  as: Tag = "h3",
}: {
  emoji: string;
  label: string;
  count?: string;
  color?: string | null;
  as?: "h2" | "h3";
}) {
  const accent = color ?? TEAM_COLOR;
  return (
    <div className="mb-3 flex items-center gap-2">
      <span
        className="grid size-8 place-items-center rounded-lg border text-sm"
        style={{
          borderColor: hexToRgba(accent, 0.25),
          backgroundColor: hexToRgba(accent, 0.1),
        }}
        aria-hidden="true"
      >
        {emoji}
      </span>
      <Tag className="font-display text-base font-semibold text-white">
        {label}
      </Tag>
      {count ? (
        <span className="text-2xs tabular-nums text-faint">{count}</span>
      ) : null}
      <span className="h-px flex-1 bg-white/[0.06]" aria-hidden="true" />
    </div>
  );
}
