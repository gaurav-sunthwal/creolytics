"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Handshake } from "lucide-react";
import { Channel, Chip } from "@/components/badges";
import { Empty, Loaded, PageHeader, TableSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { price, toPost } from "@/lib/deals";
import { day } from "@/lib/format";
import { cn } from "@/lib/utils";
import { due, nextStep, waitsForMe, type Row } from "@/lib/work";

export const dealsQuery = { queryKey: ["deals"], queryFn: () => api<Row[]>("/deals") };

/** The deadline in words, coloured and worded together so colour is never the only signal. */
export function Due({ iso, done }: { iso: string | null; done?: boolean }) {
  const d = due(iso);
  if (!iso) return <span className="text-muted-foreground">No date set</span>;
  return (
    <span className="tabular-nums">
      {day(iso)}
      {d && !done && d.soon && <Chip tone={d.late ? "bad" : "warn"} className="ml-2 align-middle">{d.text}</Chip>}
    </span>
  );
}

/** Who acts next, as words with a marker. */
export function NextUp({ row }: { row: Pick<Row, "status" | "turn" | "price" | "paidAt" | "unread"> }) {
  const n = nextStep(row);
  const label = n.who === "you" ? "Your move" : n.who === "brand" ? "Brand's move" : n.text;
  return (
    <span className="inline-flex items-center gap-1.5 text-small">
      <span aria-hidden className={cn("size-2 rounded-full", n.who === "you" ? "bg-warning" : n.who === "brand" ? "bg-sage" : "bg-border-strong")} />
      <span className={cn(n.who === "you" ? "font-medium text-warning" : "text-body")}>{label}</span>
    </span>
  );
}

export const feeLabel = (d: Pick<Row, "status">) => (d.status === "offered" ? "Proposed fee" : d.status === "declined" || d.status === "cancelled" ? "Fee" : "Agreed fee");

export function DealRows({ rows }: { rows: Row[] }) {
  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {rows.map((d) => {
        const n = nextStep(d);
        const finished = n.who === "nobody";
        return (
          <li key={d.id}>
            <Link href={d.unread || d.status === "offered" ? `/messages?deal=${d.id}` : `/deals/${d.id}`} className="focus-ring group grid gap-x-6 gap-y-3 rounded-2xl px-4 py-4 transition-colors hover:bg-subtle sm:px-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] md:items-center">
              <span className="min-w-0">
                <span className="flex items-center gap-2"><span className="truncate font-medium">{d.brand.name}</span>{d.unread && <Chip tone="accent">New message</Chip>}</span>
                <span className="mt-0.5 block truncate text-small text-body">{d.campaign.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><Channel platform={d.platform} /><span className="text-small text-body">{toPost(d.campaign.deliverables)}</span></span>
              </span>
              <span className="text-small max-md:flex max-md:gap-2"><span className="block text-muted-foreground">Post by</span><Due iso={d.campaign.goLive} done={finished || d.status === "posted"} /></span>
              <span className="text-small max-md:flex max-md:gap-2"><span className="block text-muted-foreground">{feeLabel(d)}</span><span className="font-mono text-[15px] font-medium tabular-nums">{price(d)}</span></span>
              <span className="flex items-center justify-between gap-3 md:justify-end"><NextUp row={d} /><ChevronRight aria-hidden className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Deals() {
  const query = useQuery(dealsQuery);
  return (
    <>
      <PageHeader title="Deals">Every offer and application, grouped by who needs to act next.</PageHeader>
      <Loaded query={query} skeleton={<div className="rounded-2xl border"><TableSkeleton rows={4} /></div>}>
        {(rows) => {
          if (!rows.length)
            return <div className="rounded-2xl border bg-card"><Empty icon={Handshake} title="No deals yet" action={<Button asChild><Link href="/campaigns">Browse campaigns</Link></Button>}>When a brand sends you an offer, or you apply to a campaign, it appears here.</Empty></div>;
          const groups = [
            ["Your move", "Things only you can move forward.", rows.filter(waitsForMe)],
            ["Brand's move", "Nothing to do until the brand answers.", rows.filter((d) => !waitsForMe(d) && nextStep(d).who === "brand")],
            ["Finished", "Completed, declined and cancelled deals.", rows.filter((d) => !waitsForMe(d) && nextStep(d).who === "nobody")],
          ] as const;
          return (
            <div className="space-y-8">
              {groups.filter(([, , g]) => g.length).map(([title, note, g], i) => (
                <section key={title} aria-labelledby={`group-${i}`}>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h2 id={`group-${i}`} className="display text-lg">{title} <span className="font-mono text-base text-muted-foreground tabular-nums">{g.length}</span></h2>
                    <p className="text-small text-muted-foreground max-sm:hidden">{note}</p>
                  </div>
                  <DealRows rows={[...g]} />
                </section>
              ))}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
