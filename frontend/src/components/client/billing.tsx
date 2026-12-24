"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Receipt } from "lucide-react";
import { usePlans } from "@/components/app-provider";
import { Chip } from "@/components/badges";
import { Columns } from "@/components/charts";
import { Empty, Loaded, Meter, PageHeader, Panel } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { rupees } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { day, full } from "@/lib/format";
import { billingService } from "@/lib/services/account";
import { cn } from "@/lib/utils";

export function Billing() {
  const query = useQuery({ queryKey: ["billing"], queryFn: billingService.summary });
  const plans = usePlans();
  // Opened from the pricing page's "Get started". Billing first renders on the client, after sign-in is known.
  const [choosing, setChoosing] = useState(() => typeof window !== "undefined" && new URLSearchParams(location.search).has("plan"));
  const [period, setPeriod] = useState<"month" | "year">(() => typeof window !== "undefined" && new URLSearchParams(location.search).has("yearly") ? "year" : "month");
  const yearly = period === "year";
  const buy = useAction(billingService.buyPlan, (paid) => paid ? { title: `Paid. You're on ${paid.plan}`, description: `You now have ${full(paid.credits)} credits.` } : undefined);
  return (
    <>
      <PageHeader title="Billing" actions={<Button onClick={() => setChoosing(true)}>Change plan</Button>}>Your plan, credits and invoices.</PageHeader>
      <Loaded query={query}>
        {({ client, plan, used, usage, invoices }) => (
          <div className="space-y-5">
            <div className="grid gap-5 md:grid-cols-[minmax(270px,1fr)_1.6fr]">
              <section className="flex flex-col rounded-2xl border bg-card p-6">
                <div className="flex items-center justify-between"><h2 className="text-base">{plan.name} plan</h2><Chip tone={client.status === "active" ? "good" : "warn"} className="capitalize">{client.status}</Chip></div>
                <p className="mt-4 flex items-baseline gap-2 text-body"><span className="display text-3xl text-foreground">{full(client.credits)}</span> credits left</p>
                <p className="mt-2 text-small text-body">{full(plan.credits)} {plan.price ? "credits a month" : "credits to start"} and {client.seats} {client.seats === 1 ? "seat" : "seats"}</p>
                <div className="mt-auto pt-8">
                  <div className="mb-2 flex justify-between text-small"><span className="text-muted-foreground">Credits used</span><span className="font-mono">{used} of {full(used + client.credits)}</span></div>
                  <Meter label="Credits used" value={used} max={used + client.credits} />
                  <p className="mt-3 text-small text-body">One credit unlocks a creator’s rates, insights and contact details.</p>
                </div>
              </section>
              <Panel title="Credits used per day" note="Last 14 days"><Columns name="Credits" height={210} rows={usage.map((u) => ({ label: u.day, value: u.count }))} /></Panel>
            </div>
            <Panel title="Invoices">
              {invoices.length ? (
                <div className="border-t">
                  <Table>
                    <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Invoice</TableHead><TableHead>Date</TableHead><TableHead>Item</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {invoices.map((i) => (
                        <TableRow key={i.id} className="h-12"><TableCell className="font-mono text-small">{i.id}</TableCell><TableCell>{day(i.at)}</TableCell><TableCell>{i.item}</TableCell><TableCell><Chip tone="good" icon={Check}>Paid</Chip></TableCell><TableCell className="text-right font-mono text-small">{rupees(i.amount)}</TableCell></TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : <Empty icon={Receipt} title="No invoices yet" />}
            </Panel>
            <p className="text-sm text-body">Need a company invoice or a custom credit amount? <Link href="/contact" className="focus-ring font-medium text-primary underline">Contact us</Link></p>
            {choosing && (
              <Dialog open onOpenChange={setChoosing}>
                <DialogContent className="sm:max-w-4xl">
                  <DialogHeader><DialogTitle>Change plan</DialogTitle><DialogDescription>Pay by card, UPI or netbanking through Razorpay. The plan&apos;s credits are added as soon as the payment goes through.</DialogDescription></DialogHeader>
                  <Segmented label="Pay by" className="w-fit" value={period} onChange={setPeriod} options={[{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }]} />
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {plans.map((p) => {
                      const current = p.name === plan.name;
                      const price = yearly && p.price ? p.yearly : p.price;
                      return (
                        <li key={p.name} className={cn("flex flex-col rounded-xl border p-5", current && "border-primary")}>
                          <h3 className="text-base">{p.name}</h3><p className="mt-1 font-mono text-small">{rupees(price)}{!!price && (yearly ? " a year" : " a month")}</p>
                          <p className="mt-3 mb-5 text-small text-body">{p.price === 0 ? `${full(p.credits)} credits to start` : yearly ? `${full(p.credits * 12)} credits for the year` : `${full(p.credits)} credits a month`}, {p.seats} seats</p>
                          <Button size="sm" className="mt-auto" variant={current ? "outline" : "default"} disabled={!price || buy.busy} loading={buy.busyWith?.[0] === p.name} onClick={() => buy.run([p.name, yearly, () => setChoosing(false)])}>{!price ? (current ? "Current plan" : "Write to us to move") : current ? "Buy again" : `Pay ${rupees(price)}`}</Button>
                        </li>
                      );
                    })}
                  </ul>
                </DialogContent>
              </Dialog>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}
