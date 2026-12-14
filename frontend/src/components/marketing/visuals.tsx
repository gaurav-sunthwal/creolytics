"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Mail, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { QualityBadge, StatusChip } from "@/components/badges";
import { sample, samples } from "@/components/marketing/samples";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { inr, maskName, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

const spring = { type: "spring", duration: 0.45, bounce: 0.1 } as const;
const campaign = ["cr_016", "cr_066", "cr_034", "cr_018"].map(sample);

/** Drag the budget and the list answers. */
export function DiscoverVisual() {
  const [budget, setBudget] = useState(20_000);
  const all = samples.filter((c) => c.tier === "Tier 2" && c.qualityScore >= 70);
  const hits = all.filter((c) => c.ratePerReel <= budget).sort((a, b) => b.ratePerReel - a.ratePerReel);
  return (
    <div className="w-full max-w-md">
      <label htmlFor="budget" className="flex items-baseline justify-between"><span className="font-medium">Budget for one reel</span><span className="font-mono text-lg font-medium"><NumberFlow value={budget} locales="en-IN" prefix="₹" /></span></label>
      <input id="budget" type="range" min={2000} max={100000} step={1000} value={budget} onChange={(e) => setBudget(e.target.valueAsNumber)} className="focus-ring mt-3 h-6 w-full cursor-pointer rounded accent-primary" />
      <p className="mt-2 text-small text-muted-foreground"><NumberFlow value={hits.length} className="font-medium text-foreground" /> creators in tier 2 cities, quality 70 or higher</p>
      <ul className="mt-5 h-[244px] space-y-2 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {hits.slice(0, 4).map((c) => (
            <motion.li key={c.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring} className="flex h-[55px] items-center gap-3 rounded-lg border bg-card px-3">
              <Avatar name={c.name} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{maskName(c.name)}</span><span className="block truncate text-xs text-muted-foreground">{c.category}, {c.city}</span></span>
              <span className="font-mono text-small">{inr(c.ratePerReel)}</span><span className="max-sm:hidden"><QualityBadge score={c.qualityScore} /></span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

/** Each step ticks off in turn, then the record goes live. */
export function VerifyVisual({ steps = verifySteps }: { steps?: { icon: LucideIcon; title: string; text: string }[] }) {
  const creator = sample("cr_018");
  const at = (i: number) => 0.35 + i * 0.55;
  return (
    <div className="w-full max-w-md">
      <div className="flex items-center gap-3 border-b pb-5">
        <Avatar name={creator.name} className="size-12 text-base" />
        <div className="flex-1"><p className="font-semibold">{maskName(creator.name)}</p><p className="text-small text-muted-foreground">{creator.category}, {creator.city}, {num(creator.followers)} followers</p></div>
        <motion.span initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ ...spring, delay: at(3) }}><StatusChip status="live" /></motion.span>
      </div>
      <ol className="pt-6">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative flex gap-4 pb-7 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-0.5 bg-border"><motion.span className="block size-full origin-top bg-primary" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ duration: 0.35, delay: at(i) + 0.2, ease }} /></span>}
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

export function ShortlistVisual() {
  const [picked, setPicked] = useState(campaign.slice(0, 3).map((c) => c.id));
  const total = campaign.filter((c) => picked.includes(c.id)).reduce((sum, c) => sum + c.ratePerReel, 0);
  return (
    <div className="w-full max-w-md">
      <div className="flex items-baseline justify-between pb-4"><p className="text-lg font-semibold tracking-[-0.02em]">Diwali Campaign</p><p className="text-small text-muted-foreground"><NumberFlow value={picked.length} /> creators</p></div>
      <ul className="space-y-2">
        {campaign.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:border-border-strong has-focus-visible:ring-3 has-focus-visible:ring-ring/40", on && "border-primary/40 bg-secondary/40")}>
                <input type="checkbox" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className="size-4 accent-primary outline-none" />
                <Avatar name={c.name} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{maskName(c.name)}</span><span className="block text-xs text-muted-foreground">{c.category}, {c.city}</span></span>
                <span className="font-mono text-small">{inr(c.ratePerReel)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 flex items-baseline justify-between border-t pt-4 font-medium">One reel each <NumberFlow value={total} locales="en-IN" prefix="₹" className="font-mono text-xl" /></p>
    </div>
  );
}

export function ApproveVisual() {
  const [done, setDone] = useState(false);
  return (
    <div className="w-full max-w-md">
      <div className="flex items-center justify-between gap-3 pb-4"><div><p className="text-lg font-semibold tracking-[-0.02em]">Diwali Campaign</p><p className="text-small text-muted-foreground">Requested by Tara & Thread</p></div><StatusChip status={done ? "approved" : "pending"} /></div>
      <div className="relative overflow-hidden rounded-lg border">
        <ul className="divide-y">
          {campaign.slice(0, 3).map((c) => (
            <li key={c.id} className="flex h-[58px] items-center gap-3 px-3">
              <Avatar name={c.name} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{done ? c.name : maskName(c.name)}</span>
                <motion.span key={String(done)} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: done ? "blur(0px)" : "blur(4px)" }} transition={{ duration: 0.45, ease }} aria-hidden={!done} className="flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="size-3" /> {done ? c.email : "collab@hidden.example"}</motion.span>
              </span>
              <span className="font-mono text-small">{inr(c.ratePerReel)}</span>
            </li>
          ))}
        </ul>
        {done && <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="pointer-events-none absolute inset-0" style={{ backgroundImage: watermark("Tara & Thread CL-1042", "#0b0b0f", 0.07) }} />}
      </div>
      <p className="mt-4 text-small text-body">{done ? "Approved. Contacts are open, and every view carries the company name." : "Try it as the admin: check the request, then approve it."}</p>
      <Button className="mt-4 w-full" variant={done ? "outline" : "default"} onClick={() => setDone(!done)}>{done ? "Start again" : <><Check /> Approve list</>}</Button>
    </div>
  );
}
