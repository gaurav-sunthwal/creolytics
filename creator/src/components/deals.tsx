"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Handshake, Mail } from "lucide-react";
import { Chip } from "@/components/badges";
import { Brief, DealThread } from "@/components/deal";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { price, standing, toPost, type Brand, type DealFull, type DealRow } from "@/lib/deals";
import { ago } from "@/lib/format";

type Row = DealRow & { brand: Brand };
const deals = { queryKey: ["deals"], queryFn: () => api<Row[]>("/deals") };
const waitsForMe = (d: Row) => standing(d, "creator").tone === "warn";
export const useWaiting = () => useQuery({ ...deals, select: (rows) => rows.filter((d) => waitsForMe(d) || d.unread) });

export function DealRows({ rows }: { rows: Row[] }) {
  return (
    <ul className="divide-y border-t">
      {rows.map((d) => {
        const s = standing(d, "creator");
        return (
          <li key={d.id}>
            <Link href={`/deals/${d.id}`} className="focus-ring flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-4 transition-colors hover:bg-subtle">
              <span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">{d.campaign.title}</span><span className="block truncate text-small text-muted-foreground">{d.brand.name}, {toPost(d.campaign.deliverables)}</span></span>
              <span className="flex flex-wrap items-center gap-3">{d.unread && <Chip tone="accent">New</Chip>}<span className="font-mono text-sm">{price(d)}</span><Chip tone={s.tone}>{s.label}</Chip><span className="text-small text-muted-foreground max-sm:hidden">{ago(d.updatedAt)}</span></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Deals() {
  const query = useQuery(deals);
  return (
    <>
      <PageHeader title="My deals">Offers from brands, and campaigns you applied to.</PageHeader>
      <Loaded query={query}>
        {(rows) => {
          const over = (d: Row) => ["done", "declined", "cancelled"].includes(d.status) && !waitsForMe(d);
          const groups = [["Waiting for you", rows.filter(waitsForMe)], ["Going on", rows.filter((d) => !waitsForMe(d) && !over(d))], ["Finished", rows.filter(over)]] as const;
          return rows.length
            ? <div className="space-y-5">{groups.filter(([, g]) => g.length).map(([title, g]) => <Panel key={title} title={title}><DealRows rows={g} /></Panel>)}</div>
            : <Panel><Empty icon={Handshake} title="No deals yet" action={<Button asChild variant="outline"><Link href="/campaigns">See campaigns</Link></Button>}>When a brand sends you an offer, or you apply to a campaign, it shows up here.</Empty></Panel>;
        }}
      </Loaded>
    </>
  );
}

export function DealView({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["deal", id], queryFn: () => api<DealFull & { brand: Brand }>(`/deals/${encodeURIComponent(id)}`), refetchInterval: 30_000 });
  return (
    <>
      <Link href="/deals" className="focus-ring touch-target print:hidden mb-4 inline-flex items-center gap-1.5 rounded text-small font-medium text-body hover:text-foreground"><ArrowLeft className="size-4" /> My deals</Link>
      <Loaded query={query}>
        {(d) => (
          <>
            <PageHeader title={d.campaign.title}>With {d.brand.name}</PageHeader>
            <div className="grid items-start gap-5 *:min-w-0 lg:grid-cols-[1fr_320px]">
              <DealThread key={d.posts.length} deal={d} side="creator" them={d.brand.name} />
              <div className="space-y-5 max-lg:order-first print:hidden">
                <Panel title="What they want"><div className="px-5 pb-5"><Brief campaign={d.campaign} /></div></Panel>
                {d.brand.contact && <Panel title="Contact at the brand"><div className="space-y-1 px-5 pb-5"><p>{d.brand.contact.name}</p><a href={`mailto:${d.brand.contact.email}`} className="focus-ring flex items-center gap-2 rounded text-primary underline-offset-4 hover:underline"><Mail className="size-4 shrink-0" /><span className="truncate">{d.brand.contact.email}</span></a></div></Panel>}
                {d.price > 0 && ["offered", "agreed"].includes(d.status) && <p className="px-1 text-small text-body">The brand pays you directly. Agree here when and how before you post, and never pay a brand to work with it.</p>}
              </div>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
