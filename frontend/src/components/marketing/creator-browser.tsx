"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ease, useStill } from "@/components/motion";
import { FlowPath, FlowScene, useFlowRunning } from "./flow";
import { tableSamples } from "./samples";
import styles from "./creator-browser.module.css";

// Each point lies on one of the tracks in the 1440 × 520 viewBox.
const points = [
  { id: "isha", x: 220, y: 176, size: 132 },
  { id: "arnav", x: 1175, y: 351, size: 112 },
  { id: "vidhi", x: 110, y: 384, size: 76 },
  { id: "pihu", x: 1322, y: 119, size: 82 },
  { id: "jai", x: 334, y: 390, size: 89 },
  { id: "nitara", x: 1190, y: 131, size: 107 },
  { id: "neel", x: 75, y: 99, size: 59 },
  { id: "aarohi", x: 1361, y: 307, size: 69 },
].map(point => ({ ...point, category: tableSamples.find(row => row.id === point.id)!.category }));

// Each path ends behind a portrait. Signals arrive in staggered pairs on either side.
const tracks = [
  "M-30 41 Q34 45 75 99 T220 176",
  "M1490 224 Q1436 220 1361 307 T1175 351",
  "M390 -24 C140 27 288 284 110 384",
  "M1150 -30 Q1250 9 1322 119",
  "M-36 472 C84 456 164 347 334 390",
  "M1460 70 C1380 175 1268 211 1190 131",
  "M330 556 C60 434 0 253 75 99",
  "M1030 552 C1190 511 1324 453 1361 307",
];
const mobileTracks = [
  "M-10 114 Q80 66 200 60",
  "M245 -8 Q151 5 124 69",
  "M410 102 Q357 47 276 69",
  "M-20 4 Q42 4 56 86",
  "M400 16 Q397 68 344 86",
];

function Connections({ mobile = false }: { mobile?: boolean }) {
  return (
    <svg aria-hidden viewBox={mobile ? "0 0 400 160" : "0 0 1440 520"} preserveAspectRatio="none"
      className={mobile ? styles.mobileLines : styles.lines}>
      {(mobile ? mobileTracks : tracks).map((d, i) => (
        <g key={d}>
          <path d={d} fill="none" stroke="currentColor" strokeOpacity=".26" />
          <FlowPath d={d} delay={-i * .74} duration={4.8} length={.11} width={mobile ? 1.8 : 2.6} className={styles.spark} />
        </g>
      ))}
      {!mobile && [[102,316],[232,458],[1355,214],[1092,418],[1098,72],[1242,297],[305,411],[153,310]].map(([cx,cy],i) =>
        <circle key={cx} cx={cx} cy={cy} r={i % 3 === 0 ? 4 : 2.3} fill="currentColor" opacity={i % 3 === 0 ? .8 : .45} />)}
    </svg>
  );
}

type Props = { onSelect: (category: string) => void };

export function CreatorBrowser(props: Props) {
  return (
    <FlowScene label="creator network" className={styles.network}>
      <Network {...props} />
    </FlowScene>
  );
}

function Network({ onSelect }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState("");
  const still = useStill();
  const running = useFlowRunning();
  const [spotlight, setSpotlight] = useState(0);
  // The general headline gets the first beat. Hover or keyboard focus takes priority.
  useEffect(() => {
    if (!running || still || hovered) return;
    const timer = setTimeout(() => {
      const last = window.matchMedia("(width < 48rem)").matches ? 5 : points.length - 1;
      setSpotlight(spotlight >= last ? 0 : spotlight + 1);
    }, spotlight ? 2900 : 3900);
    return () => clearTimeout(timer);
  }, [running, still, hovered, spotlight]);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 90, damping: 19 });
  const y = useSpring(pointerY, { stiffness: 90, damping: 19 });
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.24]);
  const opacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);
  const featured = hovered || (!still && spotlight ? points[spotlight - 1].id : "");
  const word = points.find(p => p.id === featured)?.category.toLowerCase() ?? "Indian";

  return (
    <div ref={stage} className={styles.stage}
      onPointerMove={event => {
        if (still || event.pointerType !== "mouse") return;
        const bounds = event.currentTarget.getBoundingClientRect();
        pointerX.set((event.clientX - bounds.left - bounds.width / 2) * .016);
        pointerY.set((event.clientY - bounds.top - bounds.height / 2) * .032);
      }}
      onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
      <motion.div className={styles.sky} style={still ? undefined : { x, y, scale, opacity }}>
        <Connections />
        <Connections mobile />
        {points.map(({ id, category, x, y, size }, i) => (
          <button key={id} type="button" aria-label={`Show ${category} creator examples`} aria-controls="profile"
            data-featured={featured === id} className={styles.portrait} style={{ "--x": x / 14.4 + "%", "--y": y / 5.2 + "%", "--size": size / 14.4 + "%", "--i": i, "--arrival": (3.65 - i * .74) + "s" } as React.CSSProperties}
            onFocus={() => setHovered(id)} onBlur={() => setHovered("")}
            onPointerEnter={e => { if (e.pointerType === "mouse") setHovered(id); }} onPointerLeave={() => setHovered("")}
            onClick={() => { setHovered(""); onSelect(category); }}>
            <Image src={`/portraits/${id}.webp`} width={360} height={360} alt="" loading="eager" unoptimized />
            <span>{category} <ArrowDown size={12} /></span>
          </button>
        ))}
      </motion.div>
      <div className={styles.intro}>
        <h1 id="home-title" aria-label="Find Indian creators for your brand">
          <span className={styles.line}>
            <motion.span layout="position" transition={{ duration: still ? 0 : .45, ease }}>Find</motion.span>{" "}
            <span className={styles.word}>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.em key={word} initial={still ? false : { y: "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  exit={still ? { opacity: 0 } : { y: "-105%", opacity: 0 }} transition={{ duration: still ? 0 : .44, ease }}>{word}</motion.em>
              </AnimatePresence>
            </span>{" "}
            <motion.span layout="position" transition={{ duration: still ? 0 : .45, ease }}>creators</motion.span>
          </span>
          <span className={styles.line}>for your brand</span>
        </h1>
        <p>Compare Instagram reel rates, views and engagement. Shortlist creators and manage deals in Creolytics.</p>
        <div className={styles.actions}>
          <Button asChild size="lg"><a href="#profile" onClick={() => onSelect("")}>Explore creators<ArrowDown /></a></Button>
          <Button asChild variant="outline" size="lg"><Link href="/book-demo">Book a demo<ArrowUpRight /></Link></Button>
        </div>
      </div>
    </div>
  );
}
