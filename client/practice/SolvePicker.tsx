"use client";

import type { Judge } from "@/shared/types";

const PLATFORMS: Record<Judge, { label: string; href: string }> = {
  leetcode: { label: "LeetCode", href: "https://leetcode.com/problemset/" },
  codeforces: { label: "Codeforces", href: "https://codeforces.com/problemset" },
  codechef: { label: "CodeChef", href: "https://www.codechef.com/practice" },
};

export function platformName(platform: Judge | "other"): string {
  if (platform === "other") return "Other";
  return PLATFORMS[platform].label;
}

export function SolvePicker({
  connected,
  onConnect,
  variant = "button",
}: {
  connected: Judge[];
  onConnect: () => void;
  variant?: "button" | "link";
}) {
  const triggerClass = variant === "button" ? "btn-primary" : "btn-link shrink-0";

  if (connected.length === 0) {
    return (
      <button type="button" className={triggerClass} onClick={onConnect}>
        Connect a handle
      </button>
    );
  }

  if (connected.length === 1) {
    const p = connected[0];
    return (
      <a
        className={variant === "button" ? "btn-primary no-underline" : "btn-link shrink-0"}
        href={PLATFORMS[p].href}
        target="_blank"
        rel="noopener noreferrer"
      >
        Solve
      </a>
    );
  }

  return (
    <details className="relative">
      <summary className={`${triggerClass} list-none cursor-pointer`}>Solve</summary>
      <div className="absolute left-0 z-20 mt-2 w-48 rounded-[6px] border border-rule bg-paper p-2 shadow-sm">
        {connected.map((p) => (
          <a
            key={p}
            className="flex min-h-[44px] items-center px-2 py-2 text-pine underline underline-offset-2"
            href={PLATFORMS[p].href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.currentTarget.closest("details")?.removeAttribute("open");
            }}
          >
            {PLATFORMS[p].label}
          </a>
        ))}
      </div>
    </details>
  );
}
