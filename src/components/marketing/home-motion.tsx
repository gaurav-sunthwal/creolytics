"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ease } from "@/components/motion";
import { cn } from "@/lib/utils";

/** A small card that bobs gently beside the hero preview. */
export function FloatChip({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.6, ease, delay: 0.8 + delay }} className={cn("absolute z-10 max-md:hidden", className)}>
      <div className="flex animate-float items-center gap-2.5 rounded-2xl border bg-card/95 px-3.5 py-2.5 text-small font-medium shadow-lift backdrop-blur" style={{ animationDelay: `${delay * 2}s` }}>{children}</div>
    </motion.div>
  );
}

/** Counts up from zero the first time it scrolls into view. */
export function CountUp({ value, suffix }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return <span ref={ref}><NumberFlow value={seen ? value : 0} suffix={suffix} /></span>;
}

/** A bar that grows to its width when it scrolls into view. */
export function GrowBar({ percent, delay = 0 }: { percent: number; delay?: number }) {
  return <motion.span className="block h-2 rounded-full bg-linear-to-r from-primary to-sage" initial={{ width: 0 }} whileInView={{ width: `${percent}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease, delay }} />;
}

type Line = { me?: boolean; text: string };

/** Plays a chat one message at a time, with a typing indicator before each reply. */
export function Chat({ lines }: { lines: Line[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const still = useReducedMotion();
  const [played, setPlayed] = useState(0);
  const shown = still && seen ? lines.length : played;
  useEffect(() => {
    if (!seen || still || played >= lines.length) return;
    const t = setTimeout(() => setPlayed(played + 1), played === 0 ? 300 : 1100);
    return () => clearTimeout(t);
  }, [seen, still, played, lines.length]);
  const typing = seen && shown < lines.length && !lines[shown].me;
  return (
    <div ref={ref} className="flex min-h-64 flex-col justify-end gap-2">
      {lines.slice(0, shown).map((l) => (
        <motion.p key={l.text} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease }} className={cn("w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug", l.me ? "ml-auto rounded-br-md bg-primary text-white" : "rounded-bl-md bg-white text-foreground shadow-float")}>
          <span className="sr-only">{l.me ? "Brand: " : "Creator: "}</span>{l.text}
        </motion.p>
      ))}
      {typing && (
        <p aria-hidden className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 shadow-float">
          {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-blink rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 0.15}s` }} />)}
        </p>
      )}
    </div>
  );
}
