"use client";

import { useEffect, useId, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Eye, Mail } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { StatusChip } from "@/components/badges";
import { budgetSamples, tableSamples, vidhi } from "@/components/marketing/samples";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, maskName, num } from "@/lib/format";
import { cn } from "@/lib/utils";


const spring = { type: "spring", duration: 0.45, bounce: 0.1 } as const;
const campaign = ["isha", "vidhi", "pihu", "jai"].map((id) => tableSamples.find((c) => c.id === id)!);

/** The budget slides up once by itself, then it is the visitor's to drag. */
export function DiscoverVisual() {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<{ stop: () => void }>(null);
  const inView = useInView(root, { once: true, amount: 0.6 });
  const still = useReducedMotion();
  const [budget, setBudget] = useState(5000);
  useEffect(() => {
    if (!inView) return;
    run.current = animate(5000, 30_000, { duration: still ? 0 : 3.2, delay: still ? 0 : 0.5, ease: [0.45, 0, 0.3, 1], onUpdate: (v) => setBudget(Math.round(v / 500) * 500) });
    return () => run.current?.stop();
  }, [inView, still]);
  const hits = budgetSamples.filter((c) => c.price <= budget).reverse();
  return (
    <div ref={root} className="w-full max-w-md">
      <label htmlFor={id} className="flex items-baseline justify-between"><span className="font-medium">Budget for one reel</span><span className="font-mono text-lg font-medium">{inr(budget)}</span></label>
      <input id={id} type="range" min={2500} max={65_000} step={500} value={budget} onPointerDown={() => run.current?.stop()} onKeyDown={() => run.current?.stop()} onChange={(e) => setBudget(e.target.valueAsNumber)} className="focus-ring mt-3 h-6 w-full cursor-pointer rounded accent-primary" />
      <p className="mt-2 text-small text-muted-foreground"><NumberFlow value={hits.length} className="font-medium text-foreground" /> of {budgetSamples.length} sample rates within budget</p>
      <ul className="mt-5 h-[244px] space-y-2 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {hits.slice(0, 4).map((c) => (
            <motion.li key={c.id} layout initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring} className="flex h-[55px] items-center gap-3 rounded-lg border bg-card px-3">
              <Avatar name={c.name} src={`/portraits/${c.id}.webp`} className="max-[410px]:hidden" /><Who name={maskName(c.name)} sub={`${c.category}, ${c.city}`} />
              <span className="font-mono text-small">{inr(c.price)}</span><span className="max-sm:hidden text-xs">{num(c.followers)} followers</span>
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
        <Avatar src="/portraits/vidhi.webp" name={vidhi.name} className="size-12 text-base" />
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

/** A local walkthrough. Advancing this example never contacts a creator. */
export function DealVisual() {
  const [stage, setStage] = useState(0);
  const steps = [
    ["Offer accepted", "One festive styling reel in Malayalam", "Simulate signing"],
    ["Agreement signed", "₹18,000 for one reel, including one revision", "Review draft"],
    ["Draft ready", "Isha added product close-ups and the campaign link.", "Approve draft"],
    ["Draft approved", "Isha can now publish and send the reel link.", "Replay example"],
  ];
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar name={campaign[0].name} src="/portraits/isha.webp" className="size-12" />
        <div><h3 className="text-lg">{campaign[0].name}</h3><p className="text-small text-body">Festive collection, example deal</p></div>
      </div>
      <ol className="my-5 border-y">
        {steps.map(([title, detail], i) => (
          <li key={title} className={cn("relative flex items-start gap-3 py-3", i > stage && "text-muted-foreground")}>
            {i < steps.length - 1 && <span aria-hidden className="absolute top-6 left-[11px] h-full w-0.5 bg-border">
              <motion.span className="block size-full origin-top bg-primary" animate={{ scaleY: i < stage ? 1 : 0 }} transition={{ duration: .32, ease }} />
            </span>}
            <motion.span key={String(i <= stage)} initial={i <= stage ? { scale: .55 } : false}
              animate={{ scale: 1 }} transition={{ ...spring, delay: .15 }}
              className={cn("relative grid size-6 shrink-0 place-items-center rounded-full border text-xs", i <= stage ? "bg-primary text-white" : "bg-card")}>
              {i <= stage ? <Check size={14} /> : i + 1}
            </motion.span>
            <div><p className="font-medium">{title}</p>{i === stage && <p aria-live="polite" className="rise mt-1 text-sm text-body">{detail}</p>}</div>
          </li>
        ))}
      </ol>
      <Button className="w-full" onClick={() => setStage((stage + 1) % steps.length)}>{steps[stage][2]}</Button>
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
              <li key={c.id} className="flex min-h-[62px] items-center gap-2 px-2 sm:px-3">
                <Avatar name={c.name} src={`/portraits/${c.id}.webp`} className="max-[410px]:hidden" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{done ? c.name : maskName(c.name)}</span>
                  <motion.span key={String(open)} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="flex items-center gap-1.5 break-all text-xs text-muted-foreground"><Mail className="size-3 shrink-0 max-sm:hidden" /> {open ? `${c.id}@example.com` : "Hidden"}</motion.span>
                </span>
                <Button size="sm" variant="outline" disabled={!done} aria-pressed={open} onClick={() => setShown(open ? "" : c.id)} className="relative z-10"><Eye /> {open ? "Hide" : "View"}</Button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-4 min-h-[2.8em] text-small text-body">{done ? "Approved. Press View to see a contact. Opening the next one hides the last." : "Try approving this example request to see what the client can open."}</p>
      <Button className="mt-3 w-full" variant={done ? "outline" : "default"} onClick={() => { setDone(!done); setShown(""); }}>{done ? "Start again" : <><Check /> Approve list</>}</Button>
    </div>
  );
}

const Who = ({ name, sub }: { name: string; sub: string }) => <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{sub}</span></span>;
