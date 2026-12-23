"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Eye, Mail } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { StatusChip } from "@/components/badges";
import { budgetSamples, tableSamples, vidhi } from "@/components/marketing/samples";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { count, inr, maskName, num } from "@/lib/format";
import { cn } from "@/lib/utils";


const spring = { type: "spring", duration: 0.45, bounce: 0.1 } as const;
const campaign = ["isha", "vidhi", "pihu", "jai"].map((id) => tableSamples.find((c) => c.id === id)!);

/** Drag the budget and the list answers. */
export function DiscoverVisual() {
  const id = useId();
  const [budget, setBudget] = useState(30_000);
  const hits = budgetSamples.filter((c) => c.price <= budget).reverse();
  return (
    <div className="w-full max-w-md">
      <label htmlFor={id} className="flex items-baseline justify-between"><span className="font-medium">Budget for one reel</span><span className="figures text-lg font-medium">{inr(budget)}</span></label>
      <input id={id} type="range" min={2500} max={65_000} step={500} value={budget} onChange={(e) => setBudget(e.target.valueAsNumber)} className="focus-ring mt-3 h-6 w-full cursor-pointer rounded accent-primary" />
      <p className="mt-2 text-small text-muted-foreground"><NumberFlow value={hits.length} className="font-medium text-foreground" /> of {budgetSamples.length} creators within budget</p>
      <ul className="mt-5 h-[244px] space-y-2 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {hits.slice(0, 4).map((c) => (
            <motion.li key={c.id} layout initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring} className="flex h-[55px] items-center gap-3 rounded-lg border bg-card px-3">
              <Avatar name={c.name} src={`/portraits/${c.id}.webp`} className="max-[410px]:hidden" /><Who name={maskName(c.name)} sub={`${c.category}, ${c.city}`} />
              <span className="figures text-small">{inr(c.price)}</span><span className="figures w-24 text-right text-xs text-muted-foreground max-sm:hidden">{num(c.followers)} followers</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

/** How a record gets checked before it goes live. */
export function VerifyVisual() {
  return (
    <div className="w-full max-w-md">
      <div className="flex items-center gap-3 border-b pb-5">
        <Avatar src="/portraits/vidhi.webp" name={vidhi.name} className="size-12 text-base" />
        <div className="flex-1"><p className="font-semibold">{maskName(vidhi.name)}</p><p className="text-small text-muted-foreground">{vidhi.category}, {vidhi.city}, {num(vidhi.followers)} followers</p></div>
        <StatusChip status="live" />
      </div>
      <ol className="pt-6">
        {verifySteps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative flex gap-4 pb-7 last:pb-0">
            {i < verifySteps.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-0.5 bg-primary" />}
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <Icon className="size-[18px]" strokeWidth={1.75} />
              <span className="absolute -right-1 -bottom-1 flex size-[18px] items-center justify-center rounded-full bg-success text-white ring-2 ring-card"><Check className="size-3" strokeWidth={3} /></span>
            </span>
            <span className="pt-0.5"><span className="block font-medium">{title}</span><span className="block text-small text-muted-foreground">{text}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Tick creators on and off and the campaign total follows. */
export function ShortlistVisual() {
  const [picked, setPicked] = useState(campaign.slice(0, 3).map((c) => c.id));
  const total = campaign.filter((c) => picked.includes(c.id)).reduce((sum, c) => sum + c.price, 0);
  return (
    <div className="w-full max-w-md">
      <div className="flex items-baseline justify-between pb-4"><p className="text-lg font-semibold tracking-[-0.02em]">Diwali campaign</p><p className="text-small text-muted-foreground">{count(picked.length, "creator")}</p></div>
      <ul className="space-y-2">
        {campaign.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:border-border-strong has-focus-visible:ring-3 has-focus-visible:ring-ring/40", on && "border-primary/40 bg-secondary/40")}>
                <input type="checkbox" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className="size-4 accent-primary outline-none" />
                <Avatar name={c.name} src={`/portraits/${c.id}.webp`} /><Who name={maskName(c.name)} sub={`${c.category}, ${c.city}`} />
                <span className="figures text-small">{inr(c.price)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 flex items-baseline justify-between border-t pt-4 font-medium">One reel each <span className="figures text-xl">{inr(total)}</span></p>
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
      <p className="mt-4 min-h-[2.8em] text-small text-body">{done ? "Approved. Press View to see a contact. Opening the next one hides the last." : "Approve the request to see what the client can open."}</p>
      <Button className="mt-3 w-full" variant={done ? "outline" : "default"} onClick={() => { setDone(!done); setShown(""); }}>{done ? "Start again" : <><Check /> Approve list</>}</Button>
    </div>
  );
}

const Who = ({ name, sub }: { name: string; sub: string }) => <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{sub}</span></span>;
