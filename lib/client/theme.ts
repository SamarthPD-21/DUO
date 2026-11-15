import type { Deadline, UserId } from "@/lib/types";

export const TEAM_COLOR = "#5ee0b5";

export interface MemberTheme {
  name: string;
  nickname: string;
  accent: string;
  accentText: string;
  soft: string;
  glow: string;
}

export const MEMBERS: Record<UserId, MemberTheme> = {
  samu: {
    name: "Samarth",
    nickname: "Samu",
    accent: "#f4b23e",
    accentText: "#f8c766",
    soft: "rgba(244, 178, 62, 0.14)",
    glow: "rgba(244, 178, 62, 0.3)",
  },
  sansu: {
    name: "Sanskriti",
    nickname: "Sansu",
    accent: "#f2668b",
    accentText: "#f78ea9",
    soft: "rgba(242, 102, 139, 0.14)",
    glow: "rgba(242, 102, 139, 0.3)",
  },
};

export interface WhoTone {
  label: string;
  color: string;
  text: string;
}

export function whoTone(who: Deadline["who"]): WhoTone {
  if (who === "both") {
    return { label: "Both", color: TEAM_COLOR, text: "#86ebc9" };
  }
  const member = MEMBERS[who];
  return { label: member.nickname, color: member.accent, text: member.accentText };
}

export const ENCOURAGEMENTS = [
  "Small brick, solid wall. Keep stacking.",
  "That's the version of you we're building.",
  "Future you just nodded in approval.",
  "One down. The world doesn't stand a chance.",
  "Momentum looks good on you.",
  "Quiet work, loud results. Keep going.",
  "This is what 'together' looks like.",
  "The gap just got smaller.",
  "Proof that showing up works.",
  "Another rep. Stronger every day.",
];

export function randomEncouragement(): string {
  return ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((char) => char + char)
          .join("")
      : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return `rgba(94, 224, 181, ${alpha})`;
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export const INTENSITY_ALPHA = [0.06, 0.28, 0.5, 0.75, 1];

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
