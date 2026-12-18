"use client";

import { useEffect, useId, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Eye, Mail } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { QualityBadge, StatusChip } from "@/components/badges";
import { budgetSamples, tableSamples, vidhi } from "@/components/marketing/samples";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, maskName, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

const spring = { type: "spring", duration: 0.45, bounce: 0.1 } as const;
const campaign = ["nitara", "vidhi", "trisha", "reyansh"].map((id) => tableSamples.find((c) => c.id === id)!);

/** The budget slides up once by itself, then it is the visitor's to drag. */
export function DiscoverVisual() {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<{ stop: () => void }>(null);
  const inView = useInView(root, { once: true, amount: 0.6 });
  const still = useReducedMotion();
  const [budget, setBudget] = useState(2000);
  useEffect(() => {
    if (!inView) return;
    run.current = animate(2000, 30_000, { duration: still ? 0 : 3.2, delay: still ? 0 : 0.5, ease: [0.45, 0, 0.3, 1], onUpdate: (v) => setBudget(Math.round(v / 500) * 500) });
    return () => run.current?.stop();
  }, [inView, still]);
  const hits = budgetSamples.filter((c) => c.price <= budget).reverse();
  return (
    <div ref={root} className="w-full max-w-md">
      <label htmlFor={id} className="flex items-baseline justify-between"><span className="font-medium">Budget for one reel</span><span className="font-mono text-lg font-medium">{inr(budget)}</span></label>
      <input id={id} type="range" min={1500} max={60_000} step={500} value={budget} onPointerDown={() => run.current?.stop()} onKeyDown={() => run.current?.stop()} onChange={(e) => setBudget(e.target.valueAsNumber)} className="focus-ring mt-3 h-6 w-full cursor-pointer rounded accent-primary" />
      <p className="mt-2 text-small text-muted-foreground"><NumberFlow value={hits.length} className="font-medium text-foreground" /> of {budgetSamples.length} example creators in tier 2 cities</p>
      <ul className="mt-5 h-[244px] space-y-2 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {hits.slice(0, 4).map((c) => (
            <motion.li key={c.id} layout initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring} className="flex h-[55px] items-center gap-3 rounded-lg border bg-card px-3">
              <Avatar name={c.name} /><Who name={maskName(c.name)} sub={`${c.category}, ${c.city}`} />
              <span className="font-mono text-small">{inr(c.price)}</span><span className="max-sm:hidden"><QualityBadge score={c.quality} /></span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

/** Each step ticks off in turn, then the record goes live. */
export function VerifyVisual() {
  const at = (i: number) => 0.35 + i * 0.55;
  return (
    <div className="w-full max-w-md">
      <div className="flex items-center gap-3 border-b pb-5">
        <Avatar name={vidhi.name} className="size-12 text-base" />
        <div className="flex-1"><p className="font-semibold">{maskName(vidhi.name)}</p><p className="text-small text-muted-foreground">{vidhi.category}, {vidhi.city}, {num(vidhi.followers)} followers</p></div>
        <motion.span initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ ...spring, delay: at(3) }}><StatusChip status="live" /></motion.span>
      </div>
      <ol className="pt-6">
        {verifySteps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative flex gap-4 pb-7 last:pb-0">
            {i < verifySteps.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-0.5 bg-border"><motion.span className="block size-full origin-top bg-primary" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ duration: 0.35, delay: at(i) + 0.2, ease }} /></span>}
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <Icon className="size-[18px]" strokeWidth={1.75} />
              <motion.span initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: "spring", duration: 0.5, bounce: 0.4, delay: at(i) }} className="absolute -right-1 -bottom-1 flex size-[18px] items-center justify-center rounded-full bg-[#1f8a4f] text-white ring-2 ring-card"><Check className="size-3" strokeWidth={3} /></motion.span>
            </span>
            <span className="pt-0.5"><span className="block font-medium">{title}</span><span className="block text-small text-muted-foreground">{text}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Creators join the list one by one and the total follows. A click on any row takes over. */
export function ShortlistVisual() {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, amount: 0.6 });
  const still = useReducedMotion();
  const touched = useRef(false);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    if (!inView) return;
    const ids = campaign.slice(0, 3).map((c) => c.id);
    const timers = ids.map((_, i) => setTimeout(() => { if (!touched.current) setPicked(ids.slice(0, i + 1)); }, still ? 0 : 600 + i * 700));
    return () => timers.forEach(clearTimeout);
  }, [inView, still]);
  const total = campaign.filter((c) => picked.includes(c.id)).reduce((sum, c) => sum + c.price, 0);
  return (
    <div ref={root} className="w-full max-w-md">
      <div className="flex items-baseline justify-between pb-4"><p className="text-lg font-semibold tracking-[-0.02em]">Diwali campaign</p><p className="text-small text-muted-foreground"><NumberFlow value={picked.length} /> {picked.length === 1 ? "creator" : "creators"}</p></div>
      <ul className="space-y-2">
        {campaign.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-300 hover:border-border-strong has-focus-visible:ring-3 has-focus-visible:ring-ring/40", on && "border-primary/40 bg-secondary/40")}>
                <input type="checkbox" checked={on} onChange={() => { touched.current = true; setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id]); }} className="size-4 accent-primary outline-none" />
                <Avatar name={c.name} /><Who name={maskName(c.name)} sub={`${c.category}, ${c.city}`} />
                <span className="font-mono text-small">{inr(c.price)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 flex items-baseline justify-between border-t pt-4 font-medium">One reel each <NumberFlow value={total} locales="en-IN" prefix="₹" className="font-mono text-xl" /></p>
    </div>
  );
}

/** Approve the list, then view contacts one at a time, as in the app. */
export function ApproveVisual() {
  const [done, setDone] = useState(false);
  const [shown, setShown] = useState("");
  return (
    <div className="w-full max-w-md">
      <div className="flex items-center justify-between gap-3 pb-4"><div><p className="text-lg font-semibold tracking-[-0.02em]">Diwali campaign</p><p className="text-small text-muted-foreground">Requested by your team</p></div><StatusChip status={done ? "approved" : "pending"} /></div>
      <div className="relative overflow-hidden rounded-lg border">
        <ul className="divide-y">
          {campaign.slice(0, 3).map((c) => {
            const open = shown === c.id;
            return (
              <li key={c.id} className="flex h-[62px] items-center gap-3 px-3">
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{done ? c.name : maskName(c.name)}</span>
                  <motion.span key={String(open)} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="flex items-center gap-1.5 truncate text-xs text-muted-foreground"><Mail className="size-3 shrink-0" /> {open ? `collab@${c.handle.replace(".", "")}.example` : "Hidden"}</motion.span>
                </span>
                <Button size="sm" variant="outline" disabled={!done} aria-pressed={open} onClick={() => setShown(open ? "" : c.id)} className="relative z-10"><Eye /> {open ? "Hide" : "View"}</Button>
              </li>
            );
          })}
        </ul>
        {done && <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="pointer-events-none absolute inset-0" style={{ backgroundImage: watermark("Your name\nYour number", "#0b0b0f", 0.07) }} />}
      </div>
      <p className="mt-4 min-h-[2.8em] text-small text-body">{done ? "Approved. Press View to see a contact. Opening the next one hides the last." : "Try our side of it: check the request, then approve it."}</p>
      <Button className="mt-3 w-full" variant={done ? "outline" : "default"} onClick={() => { setDone(!done); setShown(""); }}>{done ? "Start again" : <><Check /> Approve list</>}</Button>
    </div>
  );
}

const Who = ({ name, sub }: { name: string; sub: string }) => <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{sub}</span></span>;
