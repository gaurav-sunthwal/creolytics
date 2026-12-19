"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { Pause, Play } from "lucide-react";
import { ease, useStill } from "@/components/motion";
import { cn } from "@/lib/utils";
import { inr, num } from "@/lib/format";
import { tableSamples, medianViews, costPerThousand, type Sample } from "./samples";

const pair = ["isha", "jai"].map(id => tableSamples.find(c => c.id === id)!);
const metrics = [
  { label: "Followers", value: (c: Sample) => c.followers, format: num, note: "Isha has more than twice as many followers as Jai. How many of them usually watch a reel?" },
  { label: "Median views", value: medianViews, format: num, note: "The gap narrows when you look at the last seven reels. Isha typically gets 7,200 more views per reel." },
  { label: "Cost per 1K", value: costPerThousand, format: inr, note: "Jai costs less per 1,000 views. Divide the reel rate by median views and multiply by 1,000 to compare quotes." },
];

function Reel({ creator, second }: { creator: Sample; second: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const visible = useInView(ref, { amount: .35 });
  const still = useStill();
  const [play, setPlay] = useState<boolean>();
  const [playing, setPlaying] = useState(false);
  const source = "/videos/creators/" + creator.category.toLowerCase();
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (visible && (play ?? !still)) void video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [play, visible, still]);
  return (
    <figure className="relative aspect-[.61] overflow-hidden rounded-[7%/4.27%] bg-deep text-white shadow-lift">
      <video ref={ref} src={source + ".mp4"} poster={source + ".jpg"} muted playsInline preload="none"
        aria-hidden onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlay(false)}
        className="absolute inset-0 size-full object-cover" />
      <button type="button" onClick={() => setPlay(!playing)} aria-label={`${playing ? "Pause" : "Play"} ${creator.category} example`}
        className={cn("absolute top-2 grid size-11 place-items-center rounded-full bg-black/45 hover:bg-black/65", second ? "right-2" : "left-2")}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-[9%] pt-16 pb-[9%]">
        <p className="text-sm sm:text-xl">{creator.category}</p>
        <p className="text-xs text-white/90 sm:text-base">{inr(creator.price)} per reel</p>
      </figcaption>
    </figure>
  );
}

export function CampaignExamples() {
  const [index, setIndex] = useState(2);
  const metric = metrics[index];
  const max = Math.max(...pair.map(metric.value));
  const still = useStill();
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "center center"] });
  const left = useTransform(scrollYProgress, [0, 1], [6, -9]);
  const right = useTransform(scrollYProgress, [0, 1], [-5, 8]);
  const x = useTransform(scrollYProgress, [0, 1], ["28%", "0%"]);
  const y = useTransform(scrollYProgress, [0, 1], ["20%", "0%"]);

  return (
    <section className="overflow-clip bg-[#f7ecdd]">
      <div className="wrap grid items-center gap-10 py-16 md:grid-cols-[.9fr_1fr] md:gap-14 lg:gap-24 lg:py-28">
        <div ref={stage} className="relative mx-auto aspect-[1.1] w-full max-w-[520px]">
          <motion.div className="absolute top-[2%] left-[7%] w-[47%] origin-bottom" style={still ? { rotate: -9 } : { x, rotate: left }}>
            <Reel creator={pair[0]} second={false} />
          </motion.div>
          <motion.div className="absolute right-[6%] bottom-[2%] w-[47%] origin-bottom" style={still ? { rotate: 8 } : { y, rotate: right }}>
            <Reel creator={pair[1]} second />
          </motion.div>
        </div>
        <div>
          <h2 className="reveal">What do <em>1,000 views</em> cost?</h2>
          <p className="mt-5 max-w-lg text-lead text-body">Compare two sample creators for a festive campaign. See how the picture changes when you switch metrics.</p>
          <div role="group" aria-label="Comparison metric" className="mt-7 flex gap-4 border-b border-black/20 md:gap-6">
            {metrics.map(({label}, i) => (
              <button key={label} aria-pressed={i === index} onClick={() => setIndex(i)}
                className="focus-ring relative min-h-12 text-sm text-body aria-pressed:font-medium aria-pressed:text-foreground max-[380px]:text-xs lg:text-base">
                {label}
                {i === index && <motion.span layoutId="comparison-marker" transition={{ duration: still ? 0 : .4, ease }} className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="mt-7 space-y-5">
            {pair.map((c, i) => (
              <div key={c.id}>
                <div className="mb-2 flex justify-between text-sm sm:text-base"><span>{c.name}, {c.category}</span><motion.strong key={metric.label} initial={still ? false : { opacity: .4, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ease, duration: .5 }}>{metric.format(metric.value(c))}</motion.strong></div>
                <div className="h-3 overflow-hidden rounded-full bg-black/5">
                  <motion.div className={cn("relative h-full origin-left overflow-hidden rounded-full", i ? "bg-[#bf5b36]" : "bg-primary")}
                    initial={{ scaleX: 0 }} whileInView={{ scaleX: metric.value(c) / max }}
                    transition={{ duration: still ? 0 : .85, ease }} viewport={{ once: true }}>
                    {!still && <motion.span key={metric.label} aria-hidden className="absolute top-1/2 left-0 h-0.5 w-[10%] -translate-y-1/2 rounded-full bg-white/85"
                      initial={{ x: "-110%" }} whileInView={{ x: "1020%" }} viewport={{ once: true }}
                      transition={{ delay: .16 + i * .2, duration: 1.1, ease: "easeInOut" }} />}
                  </motion.div>
                </div>
              </div>
            ))}
            <p key={metric.label} className="rise min-h-[4.5em] max-w-lg text-body">{metric.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
