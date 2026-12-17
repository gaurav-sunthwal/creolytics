"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Mixkit stock clips illustrate categories, not individual creator profiles.
const niches = [
  ["Fashion", "Saree drapes, wedding looks and everyday styling"],
  ["Food", "Street food guides, recipe reels and restaurant reviews"],
  ["Fitness", "Home workouts, yoga flows and training tips"],
  ["Beauty", "Skincare routines, shade tests and makeup tutorials"],
  ["Tech", "Phone comparisons, unboxings and gadget reviews"],
  ["Travel", "Weekend itineraries, local guides and hotel tours"],
];

export function CreatorBrowser() {
  const gallery = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const visible = useInView(gallery, { amount: 0.2 });
  const still = useStill();
  const [selected, select] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const clip = video.current;
    if (!clip || still || !visible || paused) clip?.pause();
    else void clip.play().catch(() => {});
  }, [visible, still, paused, selected]);

  return (
    <div ref={gallery} className="wrap">
      <div role="group" aria-label="Creator categories" className="flex gap-2 max-lg:flex-col max-lg:h-[570px] lg:h-[clamp(420px,36vw,520px)] lg:gap-3">
        {niches.map(([name, text], i) => {
          const active = selected === i;
          const path = "/videos/creators/" + name.toLowerCase();
          return (
            <button key={name} type="button" aria-pressed={active} aria-label={name}
              onClick={() => select(i)} onFocus={() => select(i)}
              onPointerEnter={event => { if (event.pointerType === "mouse") select(i); }}
              className={cn("focus-ring relative isolate min-h-0 min-w-0 overflow-hidden rounded-2xl bg-deep text-left text-white transition-[flex-grow] duration-700 ease-(--ease-out) motion-reduce:transition-none lg:rounded-[26px]", active ? "flex-[5]" : "flex-1")}>
              <video key={String(active && visible && !still)} ref={active ? video : undefined} poster={path + ".jpg"} muted loop playsInline preload="none" aria-hidden
                src={active && visible && !still ? path + ".mp4" : undefined}
                className="absolute inset-0 -z-10 size-full object-cover" />
              <span className={cn("absolute inset-0 -z-10 transition-colors", active ? "bg-linear-to-t from-black/80 via-transparent" : "bg-black/40")} />
              <span className={cn("absolute font-medium tracking-tight", active ? "bottom-14 left-5 text-4xl lg:bottom-20 lg:left-8 lg:text-6xl" : "top-1/2 left-5 -translate-y-1/2 text-lg lg:top-auto lg:bottom-8 lg:left-1/2 lg:-translate-x-1/2 lg:translate-y-0 lg:rotate-180 lg:text-3xl lg:[writing-mode:vertical-rl]")}>{name}</span>
              {active && <span className="absolute bottom-3 left-5 w-[min(80vw,360px)] text-sm leading-5 text-balance lg:bottom-6 lg:left-8 lg:text-lg lg:leading-6">{text}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!still && <Button variant="outline" size="icon" aria-label={paused ? "Play videos" : "Pause videos"} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</Button>}
          <span className="text-small text-body">Sample footage</span>
        </div>
        <Button asChild><Link href="/signup">Find creators</Link></Button>
      </div>
    </div>
  );
}
