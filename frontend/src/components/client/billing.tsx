"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Receipt } from "lucide-react";
import { usePlans } from "@/components/app-provider";
import { Chip } from "@/components/badges";
import { Columns } from "@/components/charts";
import { Empty, Loaded, Meter, PageHeader, Panel } from "@/components/page";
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
  const [choosing, setChoosing] = useState(false);
  const buy = useAction(billingService.buyPlan, (paid) => paid ? { title: `Paid. You're on ${paid.plan}`, description: `You now have ${full(paid.credits)} credits.` } : undefined);
  return (
    <>
      <PageHeader title="Billing" actions={<Button onClick={() => setChoosing(true)}>Change plan</Button>}>Your plan, credits and invoices.</PageHeader>
      <Loaded query={query}>
        {({ client, plan, used, usage, invoices }) => (
          <div className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
              <section className="flex flex-col rounded-2xl border bg-card p-6">
                <div className="flex items-center justify-between"><h2 className="text-base">{plan.name} plan</h2><Chip tone="good" icon={Check}>Active</Chip></div>
                <p className="mt-3"><span className="text-[28px] font-semibold tracking-[-0.03em]">{rupees(plan.price)}</span>{plan.price !== 0 && <span className="text-muted-foreground"> a month</span>}</p>
                <p className="mt-1 text-small text-body">{full(plan.credits)} credits and {client.seats} seats</p>
                <div className="mt-auto pt-8">
                  <div className="mb-2 flex justify-between text-small"><span className="text-muted-foreground">Credits used</span><span className="font-mono">{used} of {full(used + client.credits)}</span></div>
                  <Meter label="Credits used" value={used} max={used + client.credits} />
                  <p className="mt-3"><span className="font-mono text-lg font-medium">{full(client.credits)}</span> <span className="text-body">credits left</span></p>
                </div>
              </section>
              <Panel title="Credits used per day" note="Last 14 days"><Columns name="Credits" height={210} rows={usage.map((u) => ({ label: u.day, value: u.count }))} /></Panel>
            </div>
            <p className="rounded-2xl border bg-card px-5 py-4 text-body">Need a different amount or an invoice in your company&apos;s name? <Link href="/contact" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">Write to us</Link> and we&apos;ll add them.</p>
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
            {choosing && (
              <Dialog open onOpenChange={setChoosing}>
                <DialogContent className="sm:max-w-2xl">
                  <DialogHeader><DialogTitle>Change plan</DialogTitle><DialogDescription>Pay by card, UPI or netbanking through Razorpay. The plan&apos;s credits are added as soon as the payment goes through.</DialogDescription></DialogHeader>
                  <ul className="grid gap-3 sm:grid-cols-3">
                    {plans.map((p) => {
                      const current = p.name === plan.name;
                      return (
                        <li key={p.name} className={cn("flex flex-col rounded-xl border p-5", current && "border-primary")}>
                          <h3 className="text-base">{p.name}</h3><p className="mt-1 font-mono text-small">{rupees(p.price)}</p>
                          <p className="mt-3 mb-5 text-small text-body">{full(p.credits)} {p.price === 0 ? "credits to start" : "credits a month"}, {p.seats} seats</p>
                          <Button size="sm" className="mt-auto" variant={current ? "outline" : "default"} disabled={!p.price || buy.busy} loading={buy.busyWith?.[0] === p.name} onClick={() => buy.run([p.name, () => setChoosing(false)])}>{!p.price ? (current ? "Current plan" : "Write to us to move") : current ? "Buy again" : `Pay ${rupees(p.price)}`}</Button>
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
