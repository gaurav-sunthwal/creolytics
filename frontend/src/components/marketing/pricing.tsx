"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { usePlans, useSession } from "@/components/app-provider";
import { features } from "@/components/marketing/links";
import { Soon } from "@/components/marketing/soon";
import { Button } from "@/components/ui/button";
import { appRole, rupees } from "@/config/site";
import { full } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlanName } from "@/types";

const pay = "/app/billing?plan=Plus";
const action: Record<PlanName, [label: string, href: string]> = { Free: ["Start free", "/signup"], Plus: ["Get started", `/signup?next=${encodeURIComponent(pay)}`], Max: ["Talk to us", "/book-demo"] };

/** Prices and credits come from config, or from admin Settings when someone has changed them there. */
export function PricingCards() {
  const plans = usePlans();
  const signedIn = useSession()?.role === appRole;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {plans.map((p, i) => {
        const main = p.name === "Plus";
        const [label, href] = main && signedIn ? ["Get started", pay] : action[p.name];
        return (
          <div key={p.name} className={cn("flex flex-col rounded-2xl border bg-card p-7", main && "border-2 border-primary p-[27px]")}>
            <h3 className="text-xl">{p.name}</h3>
            <p className="mt-1.5 min-h-12 text-body">{p.blurb}</p>
            <p className="mt-5 flex h-12 items-baseline gap-1.5">
              <span className="text-[36px] leading-none font-semibold tracking-[-0.04em]">{rupees(p.price)}</span>
              {p.price !== 0 && <span className="text-muted-foreground">a month</span>}
            </p>
            <p className="font-medium">{p.price === 0 ? `${full(p.credits)} free credits to start` : `${full(p.credits)} credits a month`}</p>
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
  );
}
