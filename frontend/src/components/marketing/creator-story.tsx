"use client";

import { useState } from "react";
import NumberFlow from "@number-flow/react";
import { Clapperboard, Images, CircleDashed } from "lucide-react";
import { useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { site } from "@/config/site";
import styles from "./creator-story.module.css";
import { inr } from "@/lib/format";

const formats = [
  { title: "Reel", icon: Clapperboard, rate: 7000 },
  { title: "Story", icon: CircleDashed, rate: 2500 },
  { title: "Photo post", icon: Images, rate: 4000 },
];

export function CreatorStory() {
  const [rates, setRates] = useState(formats.map(format => format.rate));
  const still = useStill();
  const total = rates.reduce((sum, rate) => sum + rate, 0);

  return (
    <section id="creators" className="relative isolate overflow-hidden bg-deep py-18 text-white lg:py-28">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-80 bg-[url(/backwaters.svg)] bg-cover bg-center opacity-35 mix-blend-luminosity mask-t-from-20% mask-t-to-95%" aria-hidden />
      <div className="wrap grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div className="max-w-xl">
          <h2 className="poster text-[clamp(2.8rem,5.65vw,5.25rem)]">Creators,<br /> name your price</h2>
          <p className="mt-6 max-w-md text-lead text-white/85">Set your rates for reels, stories and posts. Apply to campaigns or negotiate an offer directly with a brand. You keep the full fee.</p>
          <Button asChild size="lg" className="mt-8 bg-linen text-deep hover:bg-white"><a href={site.creatorsUrl}>Join as a creator</a></Button>
          <p className="mt-4 max-w-sm text-sm text-white/80">Free to join with 10,000+ followers and an Instagram Creator or Business account.</p>
        </div>
        <div className="relative mx-auto w-full max-w-[570px] sm:py-6">
          <div aria-hidden className="absolute top-0 left-1 hidden aspect-[3/4] w-[51%] -rotate-12 rounded-2xl border-[7px] border-linen bg-[url(/videos/creators/fitness.jpg)] bg-cover sm:block" />
          <div className="relative ml-auto rounded-3xl bg-card px-6 py-7 text-foreground sm:w-[71%] sm:rotate-2 sm:p-8">
            <h3 className="text-3xl">Try a rate card</h3>
            <p className="mt-1 text-sm text-body">Set a sample price for each format.</p>
            {formats.map(({title, icon: Icon}, i) => (
              <label key={title} className="mt-5 block">
                <span className="flex items-center gap-2 font-medium"><Icon className="size-4 text-primary" />{title}<span className="ml-auto text-xl tabular-nums">{inr(rates[i])}</span></span>
                <input type="range" aria-label={title + " rate"} aria-valuetext={inr(rates[i])} min={500} max={20000} step={500} value={rates[i]}
                  onChange={event => setRates(rates.map((value, index) => index === i ? Number(event.target.value) : value))}
                  style={{ backgroundSize: `${(rates[i] - 500) / 19500 * 100}% 5px, 100% 5px` }}
                  className={`focus-ring ${styles.slider}`} />
              </label>
            ))}
            <div className="relative mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-dashed border-border-strong pt-5 text-primary">
              <span>Package total</span>
              <output className="text-3xl font-medium tracking-tight"><NumberFlow animated={!still} value={total} locales="en-IN" prefix="₹" /></output>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
