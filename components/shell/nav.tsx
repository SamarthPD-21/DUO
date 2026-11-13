import {
  CalendarIcon,
  SunIcon,
  TargetIcon,
  UsersIcon,
} from "@/components/icons";

export type NavKey = "today" | "duo" | "goals" | "deadlines";

export const NAV: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "today", href: "/", label: "Today" },
  { key: "duo", href: "/duo", label: "Duo" },
  { key: "goals", href: "/goals", label: "Goals" },
  { key: "deadlines", href: "/deadlines", label: "Deadlines" },
];

export function NavGlyph({ name, size = 18 }: { name: NavKey; size?: number }) {
  if (name === "today") return <SunIcon size={size} />;
  if (name === "duo") return <UsersIcon size={size} />;
  if (name === "goals") return <TargetIcon size={size} />;
  return <CalendarIcon size={size} />;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
