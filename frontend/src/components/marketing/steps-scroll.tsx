"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring } from "motion/react";
import { ease } from "@/components/motion";
import { cn } from "@/lib/utils";

export type Step = { title: string; text: string; link: [string, string]; visual: React.ReactNode };

// One tint per step, all from the logo palette, so the panel changes as the story moves on.
const tints = ["#e6f0ec", "#f3efe6", "#dfe8d6", "#ece5d3"];

function StepText({ step, i, active, onActive }: { step: Step; i: number; active: boolean; onActive: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => { if (inView) onActive(i); }, [inView, i, onActive]);

  return (
    <div ref={ref} className="flex flex-col justify-center lg:min-h-[78vh]">
      {/* On small screens the visual sits above its text; the sticky panel takes over from lg. */}
      <motion.div initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.6, ease }} className="mb-8 flex justify-center rounded-[24px] p-4 sm:p-8 lg:hidden" style={{ background: tints[i] }}>
        <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgb(23_32_27/0.06),0_16px_40px_-20px_rgb(23_32_27/0.25)]">{step.visual}</div>
      </motion.div>
      <div className={cn("max-w-md transition-opacity duration-500 lg:opacity-30", active && "lg:opacity-100")}>
        <p className="poster text-[clamp(3rem,2rem+3vw,5rem)] text-primary">{String(i + 1).padStart(2, "0")}</p>
        <h3 className="mt-4 text-[clamp(1.75rem,1.4rem+1.2vw,2.5rem)] leading-[1.1]">{step.title}</h3>
        <p className="mt-4 text-lead text-body">{step.text}</p>
        <Link href={step.link[1]} className="focus-ring mt-6 inline-flex rounded font-medium text-primary underline-offset-4 hover:underline">{step.link[0]}</Link>
      </div>
    </div>
  );
}

/** Text scrolls on the left while a sticky panel on the right swaps to the matching part of the product. */
export function StepsScroll({ steps }: { steps: Step[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start center", "end center"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <div ref={ref} className="relative grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20">
      <div className="relative lg:pl-12">
        {/* The rail fills as you read; each step's dot lights when it is the one on screen. */}
        <div aria-hidden className="absolute top-0 bottom-0 left-[7px] hidden w-0.5 rounded-full bg-border lg:block">
          <motion.div style={{ scaleY: fill }} className="h-full w-full origin-top rounded-full bg-primary" />
        </div>
        <ol>
          {steps.map((s, i) => (
            <li key={s.title} className="relative max-lg:mb-20 max-lg:last:mb-0">
              <span aria-hidden className={cn("absolute top-1/2 -left-12 hidden size-4 -translate-y-1/2 rounded-full border-2 border-primary bg-background transition-colors duration-300 lg:block", i <= active && "bg-primary")} />
              <StepText step={s} i={i} active={i === active} onActive={setActive} />
            </li>
          ))}
        </ol>
      </div>
      <div className="hidden lg:block">
        <motion.div animate={{ backgroundColor: tints[active] }} transition={{ duration: 0.6, ease }} className="sticky top-[calc(50vh-280px)] flex h-[560px] items-center justify-center overflow-hidden rounded-[32px] p-10">
          <span aria-hidden className="poster pointer-events-none absolute -right-4 -bottom-10 text-[260px] text-primary/[0.07] select-none">{String(active + 1).padStart(2, "0")}</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={still ? { opacity: 0 } : { opacity: 0, y: 60, rotate: -3, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
              exit={still ? { opacity: 0 } : { opacity: 0, y: -50, rotate: 2, scale: 0.96 }}
              transition={{ duration: 0.45, ease }}
              className="relative w-full max-w-md rounded-2xl bg-card p-6 shadow-[0_1px_2px_rgb(23_32_27/0.06),0_24px_60px_-24px_rgb(23_32_27/0.3)]"
            >
              {steps[active].visual}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
