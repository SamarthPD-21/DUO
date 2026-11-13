import { cn } from "@/lib/client/theme";

type Tone = "team" | "samu" | "sansu" | "mint";

const TONE_TEXT: Record<Tone, string> = {
  team: "text-team-text",
  samu: "text-samu-text",
  sansu: "text-sansu-text",
  mint: "text-emerald-300",
};

export function StatTile({
  label,
  value,
  hint,
  tone = "team",
  size = "md",
  testId,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  size?: "sm" | "md";
  testId?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3">
      <p className="text-3xs font-semibold uppercase tracking-[0.14em] text-faint">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-display font-bold tabular-nums",
          size === "sm" ? "text-base" : "text-xl",
          TONE_TEXT[tone],
        )}
        data-testid={testId}
      >
        {value}
      </p>
      {hint ? <p className="text-3xs text-faint">{hint}</p> : null}
    </div>
  );
}
