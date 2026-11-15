import { BookIcon, BricksIcon, TargetIcon, UsersIcon } from "@/components/icons";

export type NavKey = "today" | "duo" | "shared" | "goals";

export const NAV: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "today", href: "/", label: "Today" },
  { key: "duo", href: "/duo", label: "Us" },
  { key: "shared", href: "/shared", label: "Shared" },
  { key: "goals", href: "/goals", label: "Goals" },
];

export function NavGlyph({ name, size = 18 }: { name: NavKey; size?: number }) {
  if (name === "today") return <BricksIcon size={size} />;
  if (name === "duo") return <UsersIcon size={size} />;
  if (name === "shared") return <BookIcon size={size} />;
  return <TargetIcon size={size} />;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
