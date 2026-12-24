"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { usePlans, useSession } from "@/components/app-provider";
import { features } from "@/components/marketing/links";
import { Soon } from "@/components/marketing/soon";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { appRole, rupees } from "@/config/site";
import { full } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlanName } from "@/types";

const PERIODS = [{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }] as const;

/** Where a plan's button leads. A signed-out brand comes back to payment after signing up. */
function action(plan: PlanName, yearly: boolean, signedIn: boolean): [label: string, href: string] {
  if (plan === "Basic") return ["Start free", "/signup"];
  if (plan === "Max") return ["Talk to us", "/book-demo"];
  const pay = `/app/billing?plan=${plan}${yearly ? "&yearly" : ""}`;
  return ["Get started", signedIn ? pay : `/signup?next=${encodeURIComponent(pay)}`];
}

/** Prices and credits come from config, or from admin Settings when someone has changed them there. */
export function PricingCards() {
  const plans = usePlans();
  const signedIn = useSession()?.role === appRole;
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["value"]>("month");
  const yearly = period === "year";
  return (<>
    <div className="mb-8 text-center"><Segmented label="Pay by" value={period} onChange={setPeriod} options={[...PERIODS]} /></div>
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      {plans.map((p, i) => {
        const main = p.name === "Plus";
        const [label, href] = action(p.name, yearly, signedIn);
        const saved = yearly && p.price && p.yearly ? p.price * 12 - p.yearly : 0;
        return (
          <div key={p.name} className={cn("flex flex-col rounded-2xl border bg-card p-6", main && "border-2 border-primary p-[23px]")}>
            <h3 className="text-xl">{p.name}</h3>
            <p className="mt-1.5 min-h-12 text-body">{p.blurb}</p>
            <p className="mt-5 flex h-12 items-baseline gap-1.5">
              <span className="text-[36px] leading-none font-semibold tracking-[-0.04em]">{rupees(yearly && p.price !== 0 ? p.yearly : p.price)}</span>
              {p.price !== 0 && <span className="text-muted-foreground">{yearly ? "a year" : "a month"}</span>}
            </p>
            {yearly && <p className="mb-1 min-h-5 text-small text-body">{saved > 0 && `Saves ${rupees(saved)} over paying monthly`}</p>}
            <p className="font-medium">{p.price === 0 ? `${full(p.credits)} free credits to start` : yearly ? `${full(p.credits * 12)} credits for the year` : `${full(p.credits)} credits a month`}</p>
            <Button asChild variant={main ? "default" : "outline"} className="mt-5"><Link href={href}>{label}</Link></Button>
            {i > 0 && <p className="mt-7 -mb-3 text-small text-muted-foreground">Everything in {plans[i - 1].name}, and:</p>}
            <ul className="mt-7 space-y-4">
              {features.flatMap(([, items]) => items).filter((f) => f.plan === p.name).map((f) => (
                <li key={f.title} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
                  <span><span className="flex items-center gap-2 font-medium">{f.title}{f.soon && <Soon />}</span><span className="block text-small text-body">{f.text}</span></span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  </>);
}
