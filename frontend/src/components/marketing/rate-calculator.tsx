"use client";

import { useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { Lock } from "lucide-react";
import { Field } from "@/components/field";
import { samples } from "@/components/marketing/samples";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES } from "@/data/mock/options";
import { estimateCampaign } from "@/lib/rates";
import type { Tier } from "@/types";

function Range({ label, range }: { label: string; range: [number, number] }) {
  return (
    <div className="py-5 first:pt-0 last:pb-0">
      <p className="text-small text-body">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[32px]">
        <NumberFlow value={range[0]} locales="en-IN" prefix="₹" /> <span className="text-lg font-normal text-muted-foreground">to</span> <NumberFlow value={range[1]} locales="en-IN" prefix="₹" />
      </p>
    </div>
  );
}

export function RateCalculator() {
  const [followers, setFollowers] = useState("80000");
  const [views, setViews] = useState("35000");
  const [category, setCategory] = useState("Fashion");
  const [tier, setTier] = useState<Tier>("Metro");
  const result = estimateCampaign(samples, { category, tier, followers: Number(followers), views: Number(views) });
  return (
    <div className="grid overflow-hidden rounded-2xl border bg-card md:grid-cols-2">
      <div className="space-y-5 p-6 sm:p-8">
        <Field id="calc-followers" label="Followers"><Input id="calc-followers" type="number" min={1} inputMode="numeric" value={followers} onChange={(e) => setFollowers(e.target.value)} /></Field>
        <Field id="calc-views" label="Average reel views" hint="Average the last 6 reels on the profile."><Input id="calc-views" type="number" min={1} inputMode="numeric" value={views} onChange={(e) => setViews(e.target.value)} /></Field>
        <Field id="calc-category" label="Category">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="calc-category" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent position="popper" className="max-h-72">{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <div><p className="mb-1.5 text-sm font-medium">City tier</p><Segmented label="City tier" value={tier} onChange={setTier} options={[{ value: "Metro", label: "Metro" }, { value: "Tier 2", label: "Tier 2" }]} className="flex [&_button]:min-h-9" /></div>
      </div>
      <div className="flex flex-col border-t bg-subtle p-6 sm:p-8 md:border-t-0 md:border-l">
        {result ? (
          <>
            <div className="divide-y" aria-live="polite"><Range label="One reel" range={result.reel} /><Range label="One story" range={result.story} /></div>
            <div className="relative mt-6 overflow-hidden rounded-2xl border bg-card p-5">
              <div aria-hidden className="space-y-2.5 blur-[5px] select-none"><p className="text-small">Cost per 1,000 views against the category</p><p className="h-2 w-4/5 rounded bg-primary" /><p className="h-2 w-3/5 rounded bg-[#a4a8b3]" /><p className="text-small">Three creators who charge less for the same reach</p></div>
              <div className="absolute inset-0 flex items-center justify-center bg-card/60"><Button asChild size="sm" variant="dark"><Link href="/signup"><Lock /> Unlock full report</Link></Button></div>
            </div>
          </>
        ) : <p className="text-body" aria-live="polite">Enter followers and views above 0 to see a price range.</p>}
        <p className="mt-auto pt-6 text-small text-muted-foreground">An estimate from this demo&apos;s sample creators. <Link href="/signup" className="focus-ring rounded font-medium text-primary hover:underline">See real rates from verified creators</Link></p>
      </div>
    </div>
  );
}
