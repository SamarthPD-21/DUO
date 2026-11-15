"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Every motion component follows the person's reduced-motion setting by default. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
