"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./flow.module.css";

const Running = createContext(false);
export const useFlowRunning = () => useContext(Running);

/** Keep continuous motion local to the visible diagram. No frame-by-frame React updates. */
export function FlowScene({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const visible = useInView(root);
  const [paused, setPaused] = useState(false);
  const action = `${paused ? "Play" : "Pause"} ${label} animation`;
  const Icon = paused ? Play : Pause;
  return (
    <div ref={root} className={cn("relative", styles.scene, className)} data-running={visible && !paused}>
      <Running.Provider value={visible && !paused}>{children}</Running.Provider>
      <button type="button" aria-label={action} title={action} onClick={() => setPaused(!paused)}
        className="absolute right-1.5 bottom-1.5 z-10 grid size-11 place-items-center rounded-full text-current opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current motion-reduce:hidden sm:right-3 sm:bottom-3">
        <span className="grid size-8 place-items-center rounded-full border border-current/30 bg-current/5 transition-colors hover:bg-current/15"><Icon size={14} fill="currentColor" /></span>
      </button>
    </div>
  );
}

/** The same travelling stroke as the original three wires, normalised to each curve. */
export function FlowPath({ d, delay = 0, duration = 2.6, length = .14, width = 2, cycles, className }: {
  d: string; delay?: number; duration?: number; length?: number; width?: number; cycles?: number; className?: string;
}) {
  return (
    <g aria-hidden className={cn(styles.pulse, className)} stroke="currentColor" fill="none" strokeLinecap="round">
      <path d={d} pathLength="1" className="animate-flow" strokeDasharray={`${length} 1.2`} strokeWidth={width} style={{ animationIterationCount: cycles, animationDelay: `${delay}s`, animationDuration: `${duration}s` }} />
    </g>
  );
}
