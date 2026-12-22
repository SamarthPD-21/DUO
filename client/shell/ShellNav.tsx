"use client";

import Link from "next/link";
import { cn } from "@/client/core/cn";

const STROKE = {
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

function Sun() {
  return (
    <>
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" {...STROKE} />
      <path d="M10 2.2v1.6M10 16.2v1.6M2.2 10h1.6M16.2 10h1.6" stroke="currentColor" {...STROKE} />
      <path d="M4.5 4.5l1.1 1.1M14.4 14.4l1.1 1.1" stroke="currentColor" {...STROKE} />
      <path d="M4.5 15.5l1.1-1.1M14.4 5.6l1.1-1.1" stroke="currentColor" {...STROKE} />
    </>
  );
}

function Brackets() {
  return (
    <>
      <path d="M7 4.5 2.8 10 7 15.5" stroke="currentColor" {...STROKE} />
      <path d="M13 4.5 17.2 10 13 15.5" stroke="currentColor" {...STROKE} />
    </>
  );
}

function Calendar() {
  return (
    <>
      <path d="M3.5 5.5h13v8.5l-3.5 3.5H3.5z" stroke="currentColor" {...STROKE} />
      <path d="M16.5 14H13v3.5M7 3v4M13 3v4M6.5 10h7" stroke="currentColor" {...STROKE} />
    </>
  );
}

/** A 20px drawing beside each tab label, in the logo's stroke. */
function TabIcon({ name }: { name: "today" | "practice" | "week" }) {
  return (
    <svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 20 20" className="shrink-0">
      {name === "today" ? <Sun /> : name === "practice" ? <Brackets /> : <Calendar />}
    </svg>
  );
}

/** The DUO signature: two strokes in the two inks. */
export function Mark() {
  return (
    <svg aria-hidden="true" width="28" height="8" viewBox="0 0 28 8" className="mt-1 block">
      <line x1="0" y1="1.5" x2="18" y2="1.5" stroke="#232C28" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="0" y1="6.5" x2="26" y2="6.5" stroke="#963F30" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const NAV = [
  { href: "/", label: "Today", icon: "today", match: (p: string) => p === "/" },
  { href: "/practice", label: "Practice", icon: "practice", match: (p: string) => p.startsWith("/practice") },
  { href: "/week", label: "Week", icon: "week", match: (p: string) => p.startsWith("/week") },
] as const;

const NAV_LINK = cn(
  "flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 text-[1rem] font-semibold no-underline",
  "max-[899px]:justify-center max-[899px]:rounded-none max-[899px]:border-t-2",
);

/** The three destinations, carrying the selected date between them. */
export function NavLinks({ pathname, query }: { pathname: string; query: string }) {
  return (
    <>
      {NAV.map((item) => {
        const active = item.match(pathname);
        const href = item.href === "/" ? (active ? "/" : query ? `/${query}` : "/") : `${item.href}${query}`;
        return (
          <Link
            key={item.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              NAV_LINK,
              active
                ? "border-pine text-pine min-[900px]:bg-mint min-[900px]:text-ink"
                : "border-transparent text-graphite hover:text-ink min-[900px]:hover:bg-[#F0EEE7]",
            )}
          >
            <TabIcon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </>
  );
}
