"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll } from "motion/react";
import { ApproveVisual, DiscoverVisual, ShortlistVisual, VerifyVisual } from "@/components/marketing/visuals";
import { ease } from "@/components/motion";
import { cn } from "@/lib/utils";

const steps: { title: string; text: string; link: [string, string]; Visual: () => React.ReactNode }[] = [
  { title: "Find creators by city, language and budget", text: "Pick a category and a follower range, then narrow it down. Filters cover tier 2 cities and regional languages too.", link: ["Start searching", "/signup"], Visual: DiscoverVisual },
  { title: "Check the record before you pay", text: "An analyst asks each creator for rates and contacts in DMs. If anything is unclear, an admin checks the record before brands can see it.", link: ["How we check creators", "/about"], Visual: VerifyVisual },
  { title: "Plan the campaign in a shortlist", text: "One list per campaign, with notes for your team. The total cost updates as you add or drop creators.", link: ["See it in a demo", "/book-demo"], Visual: ShortlistVisual },
  { title: "Get the list approved, then call", text: "Request the full list once your team agrees. Contacts open one at a time, and every view is logged.", link: ["How we keep contacts safe", "/#security"], Visual: ApproveVisual },
];

const Panel = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("relative isolate flex items-center justify-center overflow-hidden rounded-2xl bg-deep p-4 sm:p-8", className)}>
    <div aria-hidden className="grid-lines absolute inset-0 -z-10 [--line:rgb(255_255_255/0.06)]" />
    {children}
  </div>
);
const Card = ({ children }: { children: React.ReactNode }) => <div className="w-full max-w-md rounded-xl bg-card p-5 sm:p-6">{children}</div>;

/** On wide screens the panel stays put and shows the demo for whichever step is in the middle of the screen. On phones each step has its own. */
export function FeatureSteps() {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start center", "end center"] });
  const { Visual } = steps[active];
  return (
    <div className="mt-12 grid gap-x-16 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <ol ref={list} className="relative space-y-16 lg:space-y-0">
        <li aria-hidden role="presentation" className="absolute inset-y-0 left-5 hidden w-px bg-border mask-y-from-80% lg:block"><motion.span style={{ scaleY: scrollYProgress }} className="block h-full origin-top bg-primary" /></li>
        {steps.map((s, i) => (
          <motion.li key={s.title} onViewportEnter={() => setActive(i)} viewport={{ margin: "-50% 0px -50% 0px" }} className="relative flex flex-col justify-center lg:min-h-[560px]">
            <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 sm:gap-6">
              <span aria-hidden className={cn("flex size-10 items-center justify-center rounded-full border bg-background font-medium transition-colors duration-300", active === i ? "lg:border-primary lg:bg-primary lg:text-white" : "text-muted-foreground")}>{i + 1}</span>
              <div className={cn("max-w-md transition-opacity duration-300", active !== i && "lg:opacity-45 lg:focus-within:opacity-100")}>
                <h3 className="pt-0.5 text-[clamp(1.25rem,1.15rem+0.5vw,1.5rem)] leading-[1.15] text-balance">{s.title}</h3>
                <p className="mt-4 text-base text-pretty text-body">{s.text}</p>
                <Link href={s.link[1]} className="text-link mt-5">{s.link[0]}</Link>
              </div>
            </div>
            <Panel className="mt-8 lg:hidden"><Card><s.Visual /></Card></Panel>
          </motion.li>
        ))}
      </ol>
      <div className="max-lg:hidden">
        <Panel className="sticky top-[max(84px,calc(50vh-246px))] h-[560px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={active} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }} transition={{ duration: 0.4, ease }} className="flex w-full justify-center"><Card><Visual /></Card></motion.div>
          </AnimatePresence>
        </Panel>
      </div>
    </div>
  );
}
