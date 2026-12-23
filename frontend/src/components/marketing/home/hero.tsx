"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useInView } from "motion/react";
import { Pause, Play, Search } from "lucide-react";
import { GoArrow } from "@/components/marketing/go-arrow";
import { tableSamples } from "@/components/marketing/samples";
import { useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, num } from "@/lib/format";
import { brief } from "./brief";
import styles from "./hero.module.css";

// Two rounds of the eight example creators close the circle.
const reels = [...tableSamples, ...tableSamples];
const STEP = 360 / reels.length;
/** Finance has no clip, so those two show their portrait. */
const clip = (category: string) => category !== "Finance" && `/videos/creators/${category.toLowerCase()}`;

/** A ring of reels seen from inside. It drifts, follows the scroll and can be dragged. */
function Ring({ playing }: { playing: boolean }) {
  const ring = useRef<HTMLDivElement>(null);
  const near = useInView(ring);
  const turn = useRef({ angle: -80, speed: 0, scroll: 0, dragging: false, busy: 0 });

  useEffect(() => { turn.current.scroll = scrollY; }, []);
  useAnimationFrame((time, delta) => {
    const el = ring.current, t = turn.current;
    if (!el || !near) return;
    const dt = Math.min(delta, 50) / 1000;
    // The first second swings the ring into place, then it settles into a slow drift.
    const cruise = playing ? 2.5 + 75 * Math.exp(-time / 450) : 0;
    if (!t.dragging) {
      t.speed += (cruise - t.speed) * Math.min(1, dt * 4);
      t.angle += t.speed * dt;
    }
    // Chrome drops the page to 30 frames a second while two or more clips play, so they hold still during fast movement.
    if (t.dragging || scrollY !== t.scroll || Math.abs(t.speed) > 15) t.busy = time;
    const calm = time - t.busy > 250;
    t.angle += (scrollY - t.scroll) * .04;
    t.scroll = scrollY;
    el.style.setProperty("--turn", `${t.angle.toFixed(3)}deg`);
    // Only the reels in front of the visitor are shown and play.
    [...el.children].forEach((child, i) => {
      const at = Math.abs(((i * STEP + t.angle) % 360 + 540) % 360 - 180);
      const reel = child as HTMLElement, video = reel.querySelector("video");
      reel.style.visibility = at < 84 ? "visible" : "hidden";
      if (!video) return;
      if (playing && calm && at < 70) { if (video.paused) video.play().catch(() => {}); }
      else if (!video.paused) video.pause();
    });
  });
  useEffect(() => {
    if (!near) ring.current?.querySelectorAll("video").forEach(v => v.pause());
  }, [near]);

  return (
    <motion.div aria-hidden className={styles.view}
      onPanStart={() => { turn.current.dragging = true; }}
      onPan={(_, info) => { turn.current.angle -= info.delta.x * .09; }}
      onPanEnd={(_, info) => { turn.current.dragging = false; turn.current.speed = Math.max(-120, Math.min(120, -info.velocity.x * .09)); }}>
      <div ref={ring} className={styles.ring}>
        {reels.map((c, i) => {
          const source = clip(c.category);
          return (
            <figure key={i} style={{ "--i": i } as React.CSSProperties}>
              {source
                ? <video src={`${source}.mp4`} poster={`${source}.jpg`} muted loop playsInline preload="none" />
                // eslint-disable-next-line @next/next/no-img-element -- a small local file beside eleven posters
                : <img src={`/portraits/${c.id}.webp`} alt="" draggable={false} />}
              <figcaption><b>{c.category}</b>{inr(c.price)} a reel</figcaption>
            </figure>
          );
        })}
      </div>
    </motion.div>
  );
}

export function Hero() {
  const still = useStill();
  const [paused, setPaused] = useState(false);
  const Icon = paused ? Play : Pause;
  return (
    <section aria-labelledby="home-title" className={styles.hero}>
      <div className={styles.copy}>
        {/* Title and subtitle are the client's wording. */}
        <h1 id="home-title">
          <span className="line-up"><span>Stop Guessing.</span></span>{" "}
          <small className="rise [--d:.15s]">Scale Your Influencer Campaigns with Real Insights.</small>
        </h1>
        <p className="rise [--d:.25s]">Discover vetted creators, inspect deep audience analytics, and manage your entire outreach and campaign pipeline from one platform.</p>
        <div className={`rise [--d:.35s] ${styles.actions}`}>
          {/* For show, as the client asked: the search itself is behind the login. It spells out the brief the story below follows. */}
          <Link href="/login" aria-label="Search creators. Log in first" className={styles.search}>
            <Search size={20} aria-hidden /><span><span>Under {inr(brief.budget)}, {num(brief.min)} to {num(brief.max)} followers</span></span><b>Search</b>
          </Link>
          <Button asChild size="lg"><Link href="/signup">Start free<GoArrow /></Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/book-demo">Book a demo</Link></Button>
        </div>
      </div>
      <Ring playing={!still && !paused} />
      <div className={styles.foot}>
        <p>Example creators and rates</p>
        {!still && <button type="button" onClick={() => setPaused(!paused)}><Icon size={14} fill="currentColor" aria-hidden />{paused ? "Play" : "Pause"}<span className="sr-only"> the reels</span></button>}
      </div>
    </section>
  );
}
