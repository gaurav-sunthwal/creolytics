"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ease } from "@/components/motion";
import { Photo, PriceTag } from "@/components/marketing/photo";
import type { PhotoName } from "@/components/marketing/photos";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Reel-shaped photos. Pointing at one opens it and shows what a reel in that category costs. */
export function ReelWall({ reels }: { reels: { photo: PhotoName; category: string; rate: number; focus?: string }[] }) {
  const [open, setOpen] = useState(1);
  return (
    <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4 sm:scroll-px-6 sm:px-6 lg:overflow-visible lg:px-2">
      {reels.map((r, i) => {
        const on = i === open;
        return (
          <motion.button
            key={r.category} type="button" aria-pressed={on} onClick={() => setOpen(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)} onFocus={() => setOpen(i)}
            initial={{ y: 40 }} animate={{ y: 0 }} transition={{ duration: 0.7, ease, delay: i * 0.05 }}
            className={cn("group relative h-[400px] w-[240px] shrink-0 snap-start overflow-hidden rounded-xl text-left text-white outline-none focus-visible:ring-4 focus-visible:ring-primary lg:h-[min(50vh,500px)] lg:min-h-[360px] lg:w-auto lg:flex-[1_1_0%] lg:transition-[flex-grow] lg:duration-500 lg:ease-out motion-reduce:transition-none", on && "lg:flex-[2.7_1_0%]")}
          >
            <Photo name={r.photo} sizes="(min-width: 1024px) 34vw, 240px" preload={i < 2} decorative className={r.focus} />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-black/75 to-transparent" />
            <span className={cn("absolute top-5 left-4 transition-[opacity,transform] duration-300 ease-out lg:-translate-y-2 lg:opacity-0", on && "lg:translate-y-0 lg:opacity-100 lg:delay-200")}>
              <PriceTag note="average for one reel">{inr(r.rate)}</PriceTag>
            </span>
            <span className="display absolute bottom-4 left-5 text-[32px] leading-none">{r.category}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
