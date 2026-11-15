// Shared motion values. Components take durations, easings and springs from here
// instead of inlining numbers, so the whole app moves with one rhythm.

export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.32,
    slow: 0.6,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1],
    sharp: [0.4, 0, 0.2, 1],
  },
  distance: { xs: 4, sm: 8, md: 16, lg: 24 },
  scale: { press: 0.96, pop: 1.08 },
} as const;

export const springs = {
  snappy: { type: "spring", stiffness: 420, damping: 32 },
  gentle: { type: "spring", stiffness: 160, damping: 20 },
  bouncy: { type: "spring", stiffness: 520, damping: 14 },
  sheet: { type: "spring", stiffness: 380, damping: 38 },
} as const;

/** Small tactile confirmation on phones that support it. Silent elsewhere. */
export function haptic(pattern: "tap" | "success" | "win" = "tap") {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const patterns = { tap: 8, success: [10, 30, 14], win: [18, 40, 18, 40, 36] };
  try {
    navigator.vibrate(patterns[pattern]);
  } catch {
    // Some browsers throw when vibration is blocked; it is only a nicety.
  }
}
