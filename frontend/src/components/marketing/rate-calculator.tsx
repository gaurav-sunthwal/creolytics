"use client";

import { useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { useMutation } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES } from "@/config/options";
import { full } from "@/lib/format";
import { toolService } from "@/lib/services/public";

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

const MIN = 10_000, MAX = 100_000_000; // The same limits as the API.

export function RateCalculator() {
  const [followers, setFollowers] = useState("");
  const [category, setCategory] = useState("Fashion");
  const [error, setError] = useState("");
  const { mutate, data, variables, isPending, error: failed } = useMutation({ mutationFn: (v: { category: string; followers: number }) => toolService.reelRate(v.category, v.followers) });
  return (
    <div className="grid overflow-hidden rounded-2xl border bg-card md:grid-cols-2">
      <form
        noValidate className="space-y-5 p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(followers);
          if (!Number.isInteger(n) || n < MIN || n > MAX) return setError("Enter a number from 10,000 to 10 crore.");
          mutate({ category, followers: n });
        }}
      >
        <Field id="calc-followers" label="Instagram followers" error={error}><Input id="calc-followers" type="number" min={MIN} max={MAX} inputMode="numeric" value={followers} aria-invalid={!!error} onChange={(e) => { setFollowers(e.target.value); setError(""); }} /></Field>
        <Field id="calc-category" label="Category">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="calc-category" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent position="popper" className="max-h-72">{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Button type="submit" className="w-full" loading={isPending}>Show the price range</Button>
      </form>
      <div className="flex flex-col border-t bg-subtle p-6 sm:p-8 md:border-t-0 md:border-l" aria-live="polite">
        {failed ? <p className="text-destructive">{failed.message}</p> : data && variables ? (
          <>
            <div className="divide-y"><Range label="One reel" range={data.reel} /><Range label="One story" range={data.story} /></div>
            <p className="mt-6 text-small text-body">
              {data.source === "creators"
                ? `From the prices of ${data.count} ${variables.category.toLowerCase()} creators with a similar following. A story is taken as 30% of a reel.`
                : `The usual range in India for ${full(variables.followers)} followers, from published rate cards. We don't have enough real prices from ${variables.category.toLowerCase()} creators this size yet, so the category doesn't change it.`}
            </p>
          </>
        ) : <p className="text-body">Enter a follower count to see a price range.</p>}
        <p className="mt-auto pt-6 text-small text-muted-foreground">Views matter too: ask for the average of the last 6 reels. <Link href="/signup" className="focus-ring rounded font-medium text-primary hover:underline">Search creators and their prices</Link></p>
      </div>
    </div>
  );
}
