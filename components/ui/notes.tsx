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
      ? "border-team/30 bg-team/10 text-team-text"
      : "border-line text-soft";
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
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-[#ffc2ba]"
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
