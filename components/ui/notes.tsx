import { cn } from "@/lib/client/theme";

export function StatusNote({
  message,
  tone = "success",
}: {
  message: string | null;
  tone?: "success" | "info";
}) {
  const styles =
    tone === "success"
      ? "border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-200"
      : "border-white/10 bg-white/[0.04] text-soft";
  return (
    <p
      role="status"
      className={cn(
        message
          ? cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium",
              styles,
            )
          : "sr-only",
      )}
    >
      {message ?? ""}
    </p>
  );
}

export function ErrorNote({
  message,
  onRetry,
  onDismiss,
}: {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.08] px-3.5 py-2.5 text-sm text-rose-200"
    >
      <span>{message}</span>
      {onRetry ? (
        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={onRetry}>
          Retry
        </button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          className="btn-ghost px-2.5 py-1 text-xs"
          onClick={onDismiss}
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
