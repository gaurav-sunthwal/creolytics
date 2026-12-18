"use client";

import { motion } from "motion/react";
import { Check, type LucideIcon } from "lucide-react";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";

/** Each step ticks off in turn. */
export function VerifyVisual({ steps = verifySteps }: { steps?: { icon: LucideIcon; title: string; text: string }[] }) {
  const at = (i: number) => 0.35 + i * 0.55;
  return (
    <ol className="w-full max-w-md">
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
  );
}
