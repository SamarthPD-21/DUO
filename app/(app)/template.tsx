import type { ReactNode } from "react";

// Re-mounts on every navigation, so each page arrives with the same short settle.
// A CSS animation keeps the server HTML visible and honours reduced motion through the media query.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
