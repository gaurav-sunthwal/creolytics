"use client";

import { motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ease } from "@/components/motion";
import { qualityTone, qualityWord } from "@/components/badges";

const ink = { good: "#1f8a4f", warn: "#d18b00", bad: "#d4382a", accent: "", grey: "" };
// A three-quarter circle, open at the bottom.
const ARC = "M 22.3 77.7 A 40 40 0 1 1 77.7 77.7";

/** Half-dial for a score or a percentage. The colour is always backed up by a word. */
export function Gauge({ value, label, tone = qualityTone(value), suffix, size = 148 }: { value: number; label?: string; tone?: keyof typeof ink; suffix?: string; size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size * 0.88 }} role="img" aria-label={`${value}${suffix ?? " out of 100"}, ${label ?? qualityWord(value)}`}>
      <svg viewBox="4 4 92 81" className="size-full" aria-hidden>
        <path d={ARC} fill="none" stroke="var(--muted)" strokeWidth="7" strokeLinecap="round" />
        {/* The gap is longer than the arc, so the next dash never shows as a dot at the far end. */}
        <motion.path d={ARC} fill="none" stroke={ink[tone]} strokeWidth="7" strokeLinecap="round" pathLength={1} initial={{ strokeDasharray: "0.01 2" }} whileInView={{ strokeDasharray: `${Math.max(0.01, value / 100)} 2` }} viewport={{ once: true }} transition={{ duration: 1.1, ease }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1" aria-hidden>
        <span className="text-[32px] leading-none font-semibold tracking-[-0.04em]"><NumberFlow value={value} suffix={suffix} /></span>
        <span className="mt-1.5 text-xs text-muted-foreground">{label ?? qualityWord(value)}</span>
      </div>
    </div>
  );
}
