"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const tiers = [
  ["Nano", "5K to 25K", "Opening a neighbourhood café?", "Look for local food creators whose followers ask about prices, directions and opening hours."],
  ["Micro", "25K to 50K", "Testing a new product?", "Compare a few creators in the same niche. Read comments on their recent reviews to see what their followers want to know."],
  ["Mid-tier", "50K to 1L", "Launching in a new city?", "Filter by city and language, then compare typical reel views with the rate each creator quotes."],
  ["Macro", "1L to 5L", "Taking a campaign regional?", "Check where followers live before you commit a large share of your budget to one creator."],
  ["Top", "Over 5L", "Planning a national launch?", "Compare recent sponsored reels with everyday posts. Check how consistently the creator reaches people across both."],
];

// A fan of seating rows. Each point represents 1,000 followers.
// The open-ended top tier uses 7L as an example.
const ceilings = [25, 50, 100, 500, 700];
const seats = Array.from({ length: 25 }, (_, row) => {
  const count = 4 + row * 2;
  const radius = 28 + row * 9;
  return Array.from({ length: count }, (_, seat) => {
    const angle = Math.PI * 0.84 * ((seat + 0.5) / count - 0.5);
    return `M${(260 + radius * Math.sin(angle)).toFixed(2)} ${(260 - radius * Math.cos(angle)).toFixed(2)}h0`;
  });
}).flat();

// Group seats at common boundaries so the animation only updates 28 SVG paths.
const blocks = Array.from({ length: seats.length / 25 }, (_, i) => seats.slice(i * 25, i * 25 + 25).join(""));

export function AudienceDots() {
  const [active, select] = useState(2);
  const [name, range, title, advice] = tiers[active];
  return (
    <section className="wrap py-20 lg:py-28">
      <h2 className="reveal mx-auto max-w-4xl text-center text-[clamp(2.5rem,5vw,4.75rem)] leading-none">Which creators fit your campaign?</h2>
      <div role="group" aria-label="Creator size" className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-1 sm:gap-2">
        {tiers.map(([tier], i) => (
          <button key={tier} aria-pressed={active === i} onClick={() => select(i)}
            className={cn("focus-ring min-h-12 rounded-full px-1.5 text-sm font-medium transition-colors min-[360px]:px-2.5 sm:px-6 sm:text-base", active === i ? "bg-primary text-white" : "bg-subtle hover:bg-raised")}>{tier}</button>
        ))}
      </div>
      <div className="mx-auto mt-10 grid max-w-5xl items-center gap-8 md:grid-cols-2 md:gap-16">
        <figure>
          <svg aria-hidden viewBox="0 0 520 266" className="w-full">
            {blocks.map((d, i) => (
              <path key={i} d={d} strokeWidth="7" strokeLinecap="round" className={cn("transition-[stroke] duration-200 motion-reduce:transition-none", i * 25 < ceilings[active] ? "stroke-primary" : "stroke-primary/15")}
                style={{ transitionDelay: (i * 25 < ceilings[active] ? i : blocks.length - i) * 12 + "ms" }} />
            ))}
          </svg>
          <figcaption className="text-center text-sm text-body">Each dot represents 1,000 followers. {active === 4 ? "Example of 7L." : "Showing the top of this range."}</figcaption>
        </figure>
        <div aria-live="polite" className="md:min-h-60">
          <p className="text-lg text-primary">{name} creators</p>
          <p className="mt-1 text-[clamp(2rem,3.3vw,3.25rem)] leading-tight tracking-tight">{range} followers</p>
          <h3 className="mt-6 text-xl">{title}</h3>
          <p className="mt-2 max-w-md text-body">{advice}</p>
        </div>
      </div>
    </section>
  );
}
