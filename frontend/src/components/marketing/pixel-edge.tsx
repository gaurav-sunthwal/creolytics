"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useStill } from "@/components/motion";
import { cn } from "@/lib/utils";

const COLS = 18;

/**
 * The checkerboard edge that dissolves one section into the next, like the client's Modash reference.
 * The band shows the section above; `tile` is the colour of the section below. The row drifts sideways while it scrolls past.
 */
export function PixelEdge({ tile, className }: { tile: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const right = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["-5%", "3%"]);

  const row = (odd: boolean, x: MotionValue<string>) => (
    <motion.div style={{ x, gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} className="-ml-[40%] grid w-[240%] sm:-ml-[8%] sm:w-[116%]">
      {Array.from({ length: COLS }, (_, i) =>
        i % 2 !== (odd ? 1 : 0) ? <span key={i} /> : (
          // The lower row reaches down into the solid section, so it has no bottom corners.
          <span key={i} className={cn("aspect-[2.6/1] rounded-[clamp(8px,1vw,16px)]", odd && "rounded-b-none")} style={{ background: tile }} />
        ),
      )}
    </motion.div>
  );

  return (
    <div ref={ref} aria-hidden className={cn("relative overflow-hidden", className)}>
      {row(true, right)}
    </div>
  );
}
