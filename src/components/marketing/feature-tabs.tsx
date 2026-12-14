"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Tabs } from "radix-ui";
import { Photo } from "@/components/marketing/photo";
import { ApproveVisual, DiscoverVisual, ShortlistVisual, VerifyVisual } from "@/components/marketing/visuals";
import { verifySteps } from "@/components/marketing/verify-steps";
import { ease } from "@/components/motion";

const tabs = [
  { id: "discover", name: "Discover", title: "Search the way you'd brief a colleague", points: ["Type a sentence, and it turns into filters", "Every filter on every plan, including tier 2 cities and regional languages", "Reel prices are visible before you spend a credit"], photo: "peas" as const, visual: <DiscoverVisual /> },
  { id: "verify", name: "Verify", title: "Two people check every creator", points: ["An analyst asks the creator for rates and contact details", "A second person reviews the record before it goes live", "Anything older than 60 days goes back to be checked again"], photo: "saree" as const, visual: <VerifyVisual steps={verifySteps} /> },
  { id: "shortlist", name: "Shortlist", title: "See what the campaign costs as you build it", points: ["One list per campaign, with notes for your team", "The total updates as you add or drop creators", "Request the full list once everyone agrees"], photo: "curry" as const, visual: <ShortlistVisual /> },
  { id: "approve", name: "Approve", title: "Your approved list, ready to contact", points: ["Our team checks who is asking and why", "Every contact on the list opens at once", "Watermarked with your company name, so leaks can be traced"], photo: "ghats" as const, visual: <ApproveVisual /> },
];

export function FeatureTabs() {
  const [value, setValue] = useState("discover");
  const tab = tabs.find((t) => t.id === value)!;
  return (
    <Tabs.Root value={value} onValueChange={setValue}>
      <Tabs.List aria-label="Features" className="mt-8 flex w-fit max-w-full overflow-x-auto rounded-full border bg-card p-1">
        {tabs.map(({ id, name }) => (
          <Tabs.Trigger key={id} value={id} className="focus-ring relative flex min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-medium text-body transition-colors hover:text-foreground data-[state=active]:text-white sm:px-6">
            {id === value && <motion.span layoutId="feature-tab" className="absolute inset-0 rounded-full bg-dark" transition={{ type: "spring", duration: 0.45, bounce: 0.14 }} />}
            <span className="relative">{name}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value={value} className="mt-10 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/40" forceMount>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={value} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease }} className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <div>
              <h3 className="display max-w-md text-[34px] leading-[1.05]">{tab.title}</h3>
              <ul className="mt-5 max-w-md divide-y">{tab.points.map((p) => <li key={p} className="py-3.5 text-[17px] leading-snug text-body">{p}</li>)}</ul>
            </div>
            <div className="relative flex min-h-[560px] items-center justify-center overflow-hidden rounded-xl p-4 sm:p-10"><Photo name={tab.photo} sizes="(min-width: 1024px) 640px, 100vw" decorative /><div className="relative flex w-full max-w-md justify-center rounded-xl bg-card p-5 sm:p-6">{tab.visual}</div></div>
          </motion.div>
        </AnimatePresence>
      </Tabs.Content>
    </Tabs.Root>
  );
}
