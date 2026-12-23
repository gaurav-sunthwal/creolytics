"use client";

import { useEffect, useId, useRef } from "react";
import { motion, motionValue, useInView, useSpring, useTransform, type MotionValue } from "motion/react";
import { useStill } from "@/components/motion";

type Point = [number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rest = 0;
const still = motionValue(rest);

/** Neck, beak and eye for a pose from 0 (watching) to 1 (striking), nudged toward the pointer. */
function draw(pose: number, x: number, y: number) {
  const head: Point = [mix(166, 292, pose) + x * 16, mix(66, 170, pose) + y * 14];
  const angle = mix(0, 38, pose) + y * 13;
  const [sin, cos] = [Math.sin(angle * Math.PI / 180), Math.cos(angle * Math.PI / 180)];
  const at = ([px, py]: Point) => [head[0] + px * cos - py * sin, head[1] + px * sin + py * cos].map(n => n.toFixed(1)).join(" ");
  return {
    neck: `M205 318 C${mix(312, 300, pose)} ${mix(205, 190, pose)} ${mix(88, 190, pose) + x * 8} ${mix(182, 84, pose)} ${at([0, 0])}`,
    beak: `M${at([14, -31])} L${at([58, -21])} L${at([172, 11])} L${at([12, 14])} Z`,
    eye: at([13, -8]).split(" "),
  };
}

/** The bird from the logo, redrawn so its neck can move. It watches the pointer and strikes when `pose` reaches 1. */
export function Heron({ pose = still, className }: { pose?: MotionValue<number>; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const clip = useId();
  const quiet = useStill();
  const visible = useInView(svg);
  const x = useSpring(0, { stiffness: 70, damping: 16 });
  const y = useSpring(0, { stiffness: 70, damping: 16 });

  useEffect(() => {
    if (quiet || !visible) return;
    const watch = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !svg.current) return;
      const box = svg.current.getBoundingClientRect();
      const toward = (n: number) => Math.max(-1, Math.min(1, n));
      x.set(toward((e.clientX - box.left - box.width / 2) / innerWidth * 2));
      y.set(toward((e.clientY - box.top - box.height * .13) / innerHeight * 2));
    };
    addEventListener("pointermove", watch, { passive: true });
    return () => removeEventListener("pointermove", watch);
  }, [quiet, visible, x, y]);

  const parts = useTransform(() => draw(pose.get(), x.get(), y.get()));
  const neck = useTransform(parts, p => p.neck);
  const beak = useTransform(parts, p => p.beak);
  const eyeX = useTransform(parts, p => p.eye[0]);
  const eyeY = useTransform(parts, p => p.eye[1]);

  return (
    <svg ref={svg} aria-hidden viewBox="0 0 358 512" className={className} fill="none" stroke="var(--ink)" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" overflow="visible">
      <defs><clipPath id={clip}><path d={wing} /></clipPath></defs>
      <motion.path d={neck} strokeWidth={88} />
      <motion.path d={beak} fill="var(--mist)" />
      <motion.path d={neck} stroke="var(--mist)" strokeWidth={48} />
      <motion.circle cx={eyeX} cy={eyeY} r={6.5} fill="var(--ink)" stroke="none" />
      <path d="M22 500 C70 420 130 392 186 344 C150 402 128 440 136 500 Z" fill="var(--forest)" />
      <g clipPath={`url(#${clip})`} stroke="none">
        <rect width="260" height="512" fill="var(--sand)" />
        <path d="M0 330 C70 250 130 300 230 215 V512 H0 Z" fill="var(--sage)" />
        <path d="M0 400 C60 300 130 350 230 262 V512 H0 Z" fill="var(--moss)" />
        <path d="M0 462 C70 350 140 392 230 316 V512 H0 Z" fill="var(--forest)" />
      </g>
      <path d={wing} />
    </svg>
  );
}

const wing = "M20 492 C6 380 40 272 96 214 C126 184 168 176 192 192 C218 212 218 268 208 306 C198 340 150 372 112 394 C70 420 44 452 20 492 Z";
