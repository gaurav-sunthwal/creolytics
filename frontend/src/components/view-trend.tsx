"use client";

import { motion } from "motion/react";
import { ease, useStill } from "@/components/motion";

/** Recent views, oldest first. A single observation doesn't make a trend. */
export function ViewTrend({ views }: { views: number[] }) {
  const still = useStill();
  if (views.length < 2) return <span className="text-muted-foreground" aria-label="Not enough posts">—</span>;
  const max = Math.max(1, ...views);
  const points = views.map((v, i) => `${i * 84 / (views.length - 1)},${30 - 27 * v / max}`).join(" ");
  return (
    <svg viewBox="-2 0 88 32" role="img" aria-label={`Recent views, oldest first. ${views.join(", ")}`} className="inline-block w-22 align-middle text-primary">
      <polygon points={`0,31 ${points} 84,31`} fill="currentColor" opacity=".09" />
      <motion.polyline initial={still ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: still ? 0 : 1.2, ease }} fill="none" points={points} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
