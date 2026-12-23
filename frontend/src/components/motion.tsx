"use client";

import { useSyncExternalStore } from "react";
import { motion, type HTMLMotionProps } from "motion/react";

export const ease = [0.22, 1, 0.36, 1] as const;

/** Fades content up by 8px the first time it scrolls into view. */
export function Reveal({ delay = 0, ...props }: HTMLMotionProps<"div"> & { delay?: number }) {
  return <motion.div initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -80px" }} transition={{ duration: 0.5, ease, delay }} {...props} />;
}

/** Whether a media query matches. The first render says no, like the server's. */
export const useMedia = (query: string) => useSyncExternalStore((cb) => { const m = matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }, () => matchMedia(query).matches, () => false);
/** For markup that differs when motion is off. Unlike useReducedMotion, the first render matches the server's. */
export const useStill = () => useMedia("(prefers-reduced-motion: reduce)");
