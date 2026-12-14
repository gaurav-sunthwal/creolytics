"use client";

import { useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { Check } from "lucide-react";
import { usePlans } from "@/components/app-provider";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { rupees, yearlyPerMonth } from "@/config/site";
import { full } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Prices and credits come from config, or from admin Settings when someone has changed them there. */
export function PricingCards() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const plans = usePlans();
  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <Segmented label="Billing" value={billing} onChange={setBilling} options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} className="[&_button]:min-h-10 [&_button]:px-6 [&_button]:text-[15px]" />
        <p className="text-small text-body">Pay yearly and get 2 months free.</p>
      </div>
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {plans.map((p) => {
          const main = p.name === "Growth";
          const custom = p.name === "Agency" && p.price === null;
          const price = billing === "yearly" ? yearlyPerMonth(p.price) : p.price;
          return (
            <div key={p.name} className={cn("relative flex flex-col rounded-xl border bg-card p-7", main && "border-2 border-primary p-[27px]")}>
              {main && <span className="absolute -top-3.5 left-7 rounded-full bg-primary px-3 py-1 text-small font-medium text-white">Most popular</span>}
              <h3 className="text-xl">{p.name}</h3>
              <p className="mt-1.5 min-h-12 text-body">{p.blurb}</p>
              <p className="mt-5 flex h-12 items-baseline gap-1.5">
                <span className="text-[36px] leading-none font-semibold tracking-[-0.04em]">{custom ? "Custom" : price === null ? rupees(null) : <NumberFlow value={price} locales="en-IN" prefix="₹" />}</span>
                {!custom && <span className="text-muted-foreground">a month</span>}
              </p>
              <Button asChild variant={main ? "default" : "outline"} className="mt-4"><Link href={p.name === "Agency" ? "/book-demo" : "/signup"}>{p.name === "Agency" ? "Talk to us" : "Start free trial"}</Link></Button>
              <ul className="mt-7 space-y-3">
                {[`${full(p.credits)} credits a month`, `${p.seats} team seats`, ...p.features].map((f) => <li key={f} className="flex gap-3 text-body"><Check className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} /> {f}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
