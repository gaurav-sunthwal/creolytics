"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { medianViews, tableSamples, type Sample } from "@/components/marketing/samples";
import { useMedia, useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, maskName, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

// Reels are Mixkit stock clips (free licence, no credit required) in public/videos/creators.
const shown = ["Fashion", "Food", "Fitness", "Beauty", "Tech", "Travel"].map((n) => tableSamples.find((c) => c.category === n)!);

/**
 * One example creator per niche, as a client sees it before unlocking. Side by side on wide screens: one is open and its reel plays,
 * then the next opens. Pointing at one opens it and holds it there. On phones they are cards to swipe, and the one in view plays.
 */
export function CreatorBrowser({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { amount: 0.4 });
  const still = useStill();
  const wide = useMedia("(min-width: 64rem)");
  const [open, setOpen] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const playing = !paused && !still;
  return (
    <div ref={root}>
      <div className="wrap reveal flex items-end justify-between gap-8">
        <div className="flex-1 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-12">{children}</div>
        <Button variant="outline" size="icon" aria-label={paused ? "Play the reels" : "Pause the reels"} onClick={() => setPaused(!paused)} className="motion-reduce:hidden">{paused ? <Play /> : <Pause />}</Button>
      </div>
      <ul onPointerLeave={() => setHeld(false)} onBlur={() => setHeld(false)} className="wrap no-scrollbar mt-10 flex snap-x gap-3 overflow-x-auto [scroll-padding-inline:1rem] sm:[scroll-padding-inline:1.5rem] lg:h-[500px] lg:overflow-visible">
        {shown.map((c, i) => (
          <Panel key={c.id} c={c} open={open === i} wide={wide} playing={playing && inView} held={held}
            onOpen={() => { setOpen(i); setHeld(true); }} onEnd={() => setOpen((i + 1) % shown.length)} timed={!still} />
        ))}
      </ul>
    </div>
  );
}

function Panel({ c, open, wide, playing, held, timed, onOpen, onEnd }: { c: Sample; open: boolean; wide: boolean; playing: boolean; held: boolean; timed: boolean; onOpen: () => void; onEnd: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const centred = useInView(ref, { amount: 0.85 });
  const [ready, setReady] = useState(false);
  const file = `/videos/creators/${c.category.toLowerCase()}`;
  const stats = [["Followers", num(c.followers)], ["Engagement", pct(c.engagement)], ["Median views", num(medianViews(c))], ["Per reel", inr(c.price)]];
  return (
    <li ref={ref} className={cn("group relative h-[440px] w-[80vw] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-2xl bg-raised text-white transition-[flex-grow] duration-700 ease-out lg:h-full lg:w-auto lg:max-w-none lg:min-w-0 lg:shrink lg:basis-0", open ? "lg:grow-[4]" : "lg:grow")}>
      {/* As wide as the open panel, so opening uncovers the picture instead of stretching it. */}
      <div className="absolute inset-y-0 left-1/2 w-full -translate-x-1/2 lg:w-[540px]">
        <Image src={`${file}.jpg`} alt="" fill sizes="540px" className="object-cover" />
        {playing && (wide ? open : centred) && <video src={`${file}.mp4`} autoPlay muted loop playsInline aria-hidden onPlaying={() => setReady(true)} onEmptied={() => setReady(false)} className={cn("absolute inset-0 size-full object-cover transition-opacity duration-500", !ready && "opacity-0")} />}
      </div>
      <div aria-hidden className={cn("absolute inset-0 bg-linear-to-t from-deep/95 via-deep/20 via-50% to-transparent transition-colors duration-500", !open && "lg:bg-deep/25 lg:group-hover:bg-transparent")} />
      <span className={cn("absolute bottom-6 left-1/2 -translate-x-1/2 rotate-180 text-lg font-medium transition-opacity duration-300 [writing-mode:vertical-rl] max-lg:hidden", open && "opacity-0")} aria-hidden>{c.category}</span>
      <div className={cn("absolute bottom-0 left-0 w-full p-5 transition-opacity lg:w-[440px] lg:p-7", open ? "duration-500 lg:delay-200" : "duration-150 lg:opacity-0")}>
        <p className="text-small text-white/80">{c.category}, {c.city}</p>
        <h3 className="mt-0.5 text-2xl lg:text-3xl">{maskName(c.name)}</h3>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/20 pt-4 text-small lg:grid-cols-4">
          {stats.map(([k, v]) => <div key={k}><dt className="text-white/75">{k}</dt><dd className="figures mt-0.5 text-base font-medium">{v}</dd></div>)}
        </dl>
      </div>
      <button type="button" aria-pressed={open} aria-label={`Show the ${c.category.toLowerCase()} creator`} onClick={onOpen} onFocus={onOpen} onPointerEnter={(e) => e.pointerType === "mouse" && onOpen()} className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-white/70 focus-visible:ring-inset max-lg:hidden" />
      {/* The line along the bottom is the timer: when it is full, the next one opens. */}
      {open && timed && <span aria-hidden onAnimationEnd={onEnd} style={{ animationPlayState: playing && !held ? "running" : "paused" }} className="absolute inset-x-0 bottom-0 h-1 origin-left animate-[grow-x_6s_linear_both] bg-white/80 max-lg:hidden" />}
    </li>
  );
}
