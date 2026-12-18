"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useStill } from "@/components/motion";

/** Lays its child back in perspective and stands it up to full size as it scrolls into view. */
export function ScrollStage({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.15"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], still ? [0, 0] : [24, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], still ? [1, 1] : [0.86, 1]);

  return (
    <div ref={ref} className="[perspective:1600px]">
      <motion.div style={{ rotateX, scale, transformOrigin: "50% 0%" }}>{children}</motion.div>
    </div>
  );
}
