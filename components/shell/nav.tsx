import { BricksIcon, CalendarIcon, CodeIcon } from "@/components/icons";

type NavKey = "today" | "dsa" | "plan";

export const NAV: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "today", href: "/", label: "Today" },
  { key: "dsa", href: "/dsa", label: "DSA" },
  { key: "plan", href: "/plan", label: "Plan" },
];

export function NavGlyph({ name, size = 18 }: { name: NavKey; size?: number }) {
  if (name === "today") return <BricksIcon size={size} />;
  if (name === "dsa") return <CodeIcon size={size} />;
  return <CalendarIcon size={size} />;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
