/** Shown while the last refresh failed. What is on screen is still the last saved data. */
export function StaleNotice({ stale, onRetry }: { stale: boolean; onRetry: () => void }) {
  if (!stale) return null;
  return (
    <p role="status" className="meta">
      Couldn’t refresh. Showing the last saved data.{" "}
      <button type="button" className="btn-link" onClick={onRetry}>
        Try again
      </button>
    </p>
  );
}
