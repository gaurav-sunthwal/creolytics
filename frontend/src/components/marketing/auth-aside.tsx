"use client";

import { BadgeCheck, IndianRupee, LockOpen } from "lucide-react";
import { DiscoverVisual } from "@/components/marketing/visuals";

const points = [
  [IndianRupee, "See what a reel costs before you spend a credit"],
  [LockOpen, "One credit opens a creator's contact details"],
  [BadgeCheck, "Anything unclear is checked by a person first"],
] as const;

export function AuthAside() {
  return (
    <div className="w-full max-w-lg">
      <h2 className="text-[40px] leading-[1.05] tracking-[-0.03em]">Find creators who fit your city and your budget</h2>
      <div className="mt-8 flex justify-center rounded-2xl border bg-card p-6 shadow-[0_24px_64px_-24px_rgba(16,36,29,0.22)]"><DiscoverVisual /></div>
      <ul className="mt-8 space-y-3">
        {points.map(([Icon, text]) => <li key={text} className="flex items-center gap-3 text-body"><Icon className="size-5 shrink-0 text-primary" strokeWidth={1.75} /> {text}</li>)}
      </ul>
    </div>
  );
}
