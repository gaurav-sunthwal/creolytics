"use client";

import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BrandIcon } from "@/components/marketing/brand-icon";
import { daysSinceCheck, samples } from "@/components/marketing/samples";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, maskName, num, pct } from "@/lib/format";

// Mixkit stock clips (free licence, no credit required), trimmed to 8s 3:4 loops in public/videos/creators.
const NICHES = ["Fashion", "Food", "Fitness", "Beauty", "Tech", "Travel"];

const ranked = samples.filter((c) => (c.qualityScore ?? 0) >= 70).sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0));
const shown = NICHES.flatMap((n) => ranked.filter((c) => c.category === n).slice(0, 1));

/** One creator card per niche, as a client sees it before unlocking: name masked, numbers and price open. */
export function CreatorBrowser() {
  const rail = useRef<HTMLUListElement>(null);
  const still = useReducedMotion();
  const page = (dir: number) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div>
      <div className="wrap flex flex-wrap items-center justify-between gap-4">
        <p className="text-small text-muted-foreground">One top-rated creator from each niche</p>
        <div className="flex gap-2 max-sm:hidden">
          <Button variant="outline" size="icon" aria-label="Previous creators" onClick={() => page(-1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" aria-label="Next creators" onClick={() => page(1)}><ChevronRight /></Button>
        </div>
      </div>

      {/* The rail starts on the page grid and runs off the right edge. */}
      <ul ref={rail} aria-label="Creators" className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[max(1rem,calc((100vw-1248px)/2+1.5rem))] pb-4 [scroll-padding-inline:max(1rem,calc((100vw-1248px)/2+1.5rem))] sm:gap-5">
          {shown.map((c, i) => (
            <motion.li
              key={c.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10% 0px" }}
              transition={{ duration: 0.5, ease, delay: i * 0.06 }}
              className="w-[78vw] max-w-[340px] shrink-0 snap-start rounded-[30px] border bg-card p-2 shadow-[0_1px_2px_rgb(23_32_27/0.05),0_20px_40px_-28px_rgb(23_32_27/0.35)] sm:w-[300px] lg:w-[320px]"
            >
              <article className="group relative aspect-[3/4] overflow-hidden rounded-[24px] bg-raised text-white">
                <video src={`/videos/creators/${c.category.toLowerCase()}.mp4`} poster={`/videos/creators/${c.category.toLowerCase()}.jpg`} autoPlay={!still} muted loop playsInline preload="metadata" aria-hidden className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-(--ease-out) group-hover:scale-[1.05]" />
                <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.28),transparent_30%,transparent_45%,rgb(10_20_16/0.88))]" />
                <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                  <span className="rounded-full bg-black/35 px-3.5 py-1.5 text-[14px] font-medium backdrop-blur-md">{c.category}</span>
                  <span className="flex size-10 items-center justify-center rounded-full bg-white shadow-sm"><BrandIcon brand="instagram" className="size-5" /></span>
                </div>
                <div className="absolute inset-x-5 bottom-5">
                  <p className="text-xl font-medium">{maskName(c.name)}</p>
                  <p className="text-small text-white/75">{c.city}, checked {daysSinceCheck(c)}d ago</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-white/20 pt-3 text-small">
                    <div><dt className="text-white/65">Followers</dt><dd className="font-medium tabular-nums">{num(c.followers)}</dd></div>
                    <div><dt className="text-white/65">Engagement</dt><dd className="font-medium tabular-nums">{pct(c.engagementRate)}</dd></div>
                    <div><dt className="text-white/65">Quality</dt><dd className="font-medium tabular-nums">{c.qualityScore}/100</dd></div>
                  </dl>
                  <p className="mt-3"><span className="text-2xl font-medium tabular-nums">{inr(c.ratePerReel)}</span> <span className="text-small text-white/70">a reel</span></p>
                </div>
              </article>
            </motion.li>
          ))}
      </ul>
    </div>
  );
}
