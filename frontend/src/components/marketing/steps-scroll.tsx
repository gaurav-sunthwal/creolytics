"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { ease, useStill } from "@/components/motion";
import { FlowPath } from "./flow";
import { cn } from "@/lib/utils";

export type Step = { label: string; title: string; text: string; link: [string, string]; visual: React.ReactNode };
const tints = ["#c3dfc6", "#e7d8be", "#b9d7db", "#f3cbb1"];

export function StepsScroll({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0);
  const still = useStill();
  const paths = useRef<SVGSVGElement>(null);
  const visible = useInView(paths);
  const step = steps[active];
  return (
    <div>
      <div role="group" aria-label="Campaign steps" className="grid grid-cols-4 border-b border-white/20">
        {steps.map((s, i) => (
          <button key={s.label} type="button" aria-pressed={i === active} aria-controls="workflow-example" onClick={() => setActive(i)}
            className={cn("relative flex flex-col items-center justify-center gap-1 py-4 text-sm font-medium transition-colors sm:flex-row sm:gap-4 sm:py-6 sm:text-xl lg:text-2xl", i === active ? "text-[#d3f2bf]" : "text-white/70 hover:text-white")}>
            <span aria-hidden className="font-mono text-xs opacity-80 sm:text-sm">0{i+1}</span>{s.label}
            {i === active && <motion.span layoutId="workflow-marker" transition={{ duration: still ? 0 : .48, ease }} className="absolute inset-x-0 bottom-0 h-[3px] bg-[#d3f2bf]" />}
          </button>
        ))}
      </div>
      <svg aria-hidden ref={paths} viewBox="0 0 1000 72" preserveAspectRatio="none" className="block h-12 w-full text-[#d3f2bf] sm:h-16">
        {steps.map((s, i) => {
          const from = (i + .5) * 1000 / steps.length;
          const to = 630 + i * 60;
          const route = `M${from} 0 C${from} 44 ${to} 22 ${to} 72`;
          return (
            <g key={s.label}>
              <path d={route} fill="none" stroke="currentColor" strokeOpacity={i === active ? .55 : .17} vectorEffect="non-scaling-stroke" />
              {visible && <FlowPath key={active} d={route} cycles={2} width={i === active ? 3 : 2} delay={i * .18} duration={2}
                className={i === active ? "opacity-100" : "opacity-40"} />}
            </g>
          );
        })}
      </svg>
      <div id="workflow-example" className="grid items-center gap-6 max-md:border-t max-md:border-white/20 md:grid-cols-[.85fr_1.15fr] md:gap-12 lg:gap-24">
        <div key={step.label} aria-live="polite" className="rise max-w-lg max-md:pt-5">
          <h3 className="text-[clamp(1.75rem,3.2vw,3rem)] leading-[1.08]">{step.title}</h3>
          <p className="mt-5 text-lead text-white/80">{step.text}</p>
          <Link href={step.link[1]} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded font-medium text-[#d3f2bf] underline-offset-4 hover:underline">{step.link[0]}<ArrowUpRight size={17} /></Link>
        </div>
        <div style={{ backgroundColor: tints[active] }} className="relative isolate grid min-w-0 place-items-center overflow-hidden rounded-[26px] p-3 text-foreground transition-colors duration-500 sm:min-h-[510px] sm:p-7 md:max-lg:p-4">
          <motion.svg aria-hidden className="absolute inset-0 -z-10 size-full" viewBox="0 0 600 510" preserveAspectRatio="xMidYMid slice" animate={{ rotate: active * 30 }} transition={{ duration: still ? 0 : 1.1, ease }}>
            {Array.from({length: 24}, (_, i) => <ellipse key={i} cx="300" cy="255" rx={140+i*13} ry={96+i*8} transform={`rotate(${i * 3.5 - 48} 300 255)`} fill="none" stroke="currentColor" opacity=".16" />)}
          </motion.svg>
          <motion.div key={step.label} initial={still ? false : { y: 28, rotate: -2, scale: .92, opacity: .45 }} animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }} transition={{ duration: still ? 0 : .7, ease }}
            className="w-full min-w-0 max-w-md rounded-2xl bg-card p-4 shadow-lift lg:p-6">{step.visual}</motion.div>
        </div>
      </div>
    </div>
  );
}
