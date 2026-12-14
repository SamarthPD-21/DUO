import { BookIcon, BricksIcon, CalendarIcon, CodeIcon, UsersIcon } from "@/components/icons";

export type NavKey = "today" | "dsa" | "plan" | "duo" | "shared";

export const NAV: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "today", href: "/", label: "Today" },
  { key: "dsa", href: "/dsa", label: "DSA" },
  { key: "plan", href: "/plan", label: "Plan" },
  { key: "duo", href: "/duo", label: "Us" },
  { key: "shared", href: "/shared", label: "Shared" },
];

export function NavGlyph({ name, size = 18 }: { name: NavKey; size?: number }) {
  if (name === "today") return <BricksIcon size={size} />;
  if (name === "dsa") return <CodeIcon size={size} />;
  if (name === "plan") return <CalendarIcon size={size} />;
  if (name === "duo") return <UsersIcon size={size} />;
  return <BookIcon size={size} />;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
