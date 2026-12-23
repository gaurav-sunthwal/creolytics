"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import { costPerThousand, medianViews, tableSamples } from "@/components/marketing/samples";
import { Button } from "@/components/ui/button";
import { inr, num, pct } from "@/lib/format";
import { brief, matches, pick } from "./brief";
import { Heron } from "./heron";
import styles from "./scene.module.css";

const SampleDrawer = dynamic(() => import("@/components/client/demo-profile").then(m => m.SampleDrawer));

const steps = [
  ["Start with everyone", "Eight example creators. Nitara has the biggest following, so guessing would start there."],
  ["Set the brief", `Up to ${inr(brief.budget)} a reel and ${num(brief.min)} to ${num(brief.max)} followers. Three creators drop out.`],
  ["Compare what views cost", "Divide the reel rate by median views. Aarohi has the most followers left, and the most expensive views."],
  ["Pick with a reason", "Jai has the smallest following of the five and the cheapest views."],
];

// Must match the media query in scene.module.css that lays the scene out as a plain page.
const FLAT = "(prefers-reduced-motion: reduce), (height < 560px)";
const watch = (cb: () => void) => { const m = matchMedia(FLAT); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const useFlat = () => useSyncExternalStore(watch, () => matchMedia(FLAT).matches, () => false);

const dearest = costPerThousand(matches[matches.length - 1]);

/** Where each card stands: a row, then columns by cost. The stylesheet moves between them. */
function places(id: string, i: number) {
  const rank = matches.findIndex(c => c.id === id);
  return {
    "--col": i % 4, "--row": i < 4 ? 1 : 0, "--i": i,
    "--rank": rank, "--out": rank < 0 ? 1 : 0, "--lost": id === pick.id ? 0 : 1,
    "--cost": rank < 0 ? 0 : costPerThousand(matches[rank]) / dearest,
  } as React.CSSProperties;
}

function Pick({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  const top = Math.max(...pick.reels);
  const facts = [["Followers", num(pick.followers)], ["Median views", num(medianViews(pick))], ["Engagement", pct(pick.engagement)], ["Per reel", inr(pick.price)]];
  return (
    <div className={styles.pick} inert={!active}>
      <p className={styles.verdict}><strong>{inr(costPerThousand(pick))}</strong> per 1,000 views</p>
      <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className={styles.reels} role="img" aria-label={`Views on ${pick.name}’s last seven example reels, from ${num(Math.min(...pick.reels))} to ${num(top)}`}>
        {pick.reels.map((views, i) => <span key={i} style={{ "--h": views / top, "--i": i } as React.CSSProperties} />)}
      </div>
      <p className={styles.note}>Views on the last seven reels</p>
      <div className={styles.actions}>
        <Button onClick={() => setOpen(true)} aria-haspopup="dialog">Open Jai’s example profile</Button>
        <Button asChild variant="outline"><Link href="/signup">Find your own</Link></Button>
      </div>
      {open && <SampleDrawer creator={pick} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Eight creators become one as the page scrolls. One number, --p, runs from 0 to 1 and the stylesheet does the rest. */
export function Scene() {
  const track = useRef<HTMLElement>(null);
  const flat = useFlat();
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: .0005 });
  const pose = useTransform(p, [.35, .5, .66, .72, .82], [0, .22, .22, 1, .12]);
  const [picked, setPicked] = useState(false);
  useMotionValueEvent(p, "change", v => setPicked(v > .78));

  return (
    <section ref={track} id="profile" aria-label="How Creolytics narrows down creators" className={styles.track}>
      <motion.div className={styles.stage} style={{ "--p": p } as unknown as React.CSSProperties}>
        <div className={styles.inner}>
          <div className={styles.field} style={{ "--cheapest": costPerThousand(pick) / dearest } as React.CSSProperties}>
            <Heron pose={flat ? undefined : pose} className={styles.heron} />
            <ul className={styles.cards}>
              {tableSamples.map((c, i) => (
                <li key={c.id} style={places(c.id, i)}>
                  <Image src={`/portraits/${c.id}.webp`} width={360} height={360} alt="" unoptimized loading="eager" />
                  <p>{c.name.split(" ")[0]}<span><span>{num(c.followers)}<span className="sr-only"> followers</span></span><span>{inr(c.price)}<span className="sr-only"> a reel</span></span></span></p>
                  <b>{inr(costPerThousand(c))}</b>
                </li>
              ))}
            </ul>
          </div>

          <ol className={styles.steps}>
            {steps.map(([title, text], i) => <li key={title} style={{ "--n": i + 1 } as React.CSSProperties}><h2>{title}</h2><p>{text}</p></li>)}
          </ol>

          <Pick active={flat || picked} />
        </div>
        <div className={styles.ground}>
          <div className="wrap">
            <p>Example creators. Names and figures are illustrative.</p>
            <span aria-hidden className={styles.progress}>{steps.map(([title], i) => <i key={title} style={{ "--n": i + 1 } as React.CSSProperties} />)}</span>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
