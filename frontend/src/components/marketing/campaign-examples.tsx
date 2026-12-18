"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { Photo } from "@/components/marketing/photo";
import { Button } from "@/components/ui/button";
import { useStill, ease } from "@/components/motion";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

const examples = [
  { label: "Launch a product", photo: "palette", brief: "Show a new eyeshadow palette on different skin tones. Shortlist beauty creators who film swatches in daylight.", count: 4, rate: 7500, link: "/signup" },
  { label: "Reach a new city", photo: "chai", brief: "Introduce a chai delivery service in Pune. Look for Marathi food creators who review local cafés and speak to commuters.", count: 3, rate: 5000, link: "/signup" },
  { label: "Try a first campaign", photo: "laddu", brief: "Test a festive sweet box with one local food creator. Agree on the reel price and a way to track orders before sending a box.", count: 1, rate: 3500, link: "/book-demo" },
] as const;

export function CampaignExamples() {
  const [active, select] = useState(0);
  const still = useStill();
  const example = examples[active];

  return (
    <section className="bg-subtle py-20 lg:py-28">
      <div className="wrap grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="poster mb-9 text-[clamp(2.75rem,5vw,5rem)]">What are you planning?</h2>
          {examples.map(({ label, brief, link }, i) => (
            <div key={label} className="border-t border-border-strong last:border-b">
              <h3>
                <button className="focus-ring flex w-full items-center justify-between gap-3 py-5 text-left text-xl sm:text-2xl" aria-expanded={active === i} aria-controls={`campaign-${i}`} aria-disabled={active === i} onClick={() => select(i)}>
                  {label}<ChevronRight className={cn("size-5 transition-transform", active === i && "rotate-90")} />
                </button>
              </h3>
              <div id={`campaign-${i}`} hidden={active !== i} className="pb-6">
                <p className="max-w-md text-body">{brief}</p>
                <Button asChild className="mt-5"><Link href={link}>{link === "/signup" ? "Start free" : "Book a demo"}</Link></Button>
              </div>
            </div>
          ))}
        </div>
        <div className="relative isolate aspect-[5/4] overflow-hidden rounded-[28px] bg-raised lg:aspect-square">
          <motion.div key={example.photo} initial={still ? false : { scale: 1.08, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.65, ease }} className="absolute inset-0 -z-10">
            <Photo name={example.photo} sizes="(min-width: 1024px) 560px, 100vw" decorative />
          </motion.div>
          <div aria-live="polite" className="absolute inset-x-3 bottom-3 rounded-2xl bg-card px-5 py-4 sm:inset-x-6 sm:bottom-6 sm:p-6">
            <p className="text-sm text-body">Example budget for one reel per creator</p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <p>{example.count} {example.count === 1 ? "creator" : "creators"} × {inr(example.rate)}</p>
              <p className="text-2xl font-medium text-primary sm:text-3xl">{inr(example.count * example.rate)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
