import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronRight, Clock, FileCheck2, Headset, Layers, UsersRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { StatusChip } from "@/components/badges";
import { Cta } from "@/components/marketing/cta";
import { PageHero } from "@/components/marketing/page-hero";
import { Heading, Section } from "@/components/marketing/section";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { plans, site } from "@/config/site";
import { full } from "@/lib/format";

export const metadata: Metadata = { title: "For agencies", description: `Run creator campaigns for many brands from one ${site.name} account.`, alternates: { canonical: "/agencies" } };

const agency = plans.find((p) => p.name === "Agency")!;
const brands = [["Nimbu Beverages", "Summer launch", 14, "approved"], ["Urban Kadhai", "Cookware reels", 9, "pending"], ["Pahadi Trails", "Monsoon treks", 11, "approved"], ["Little Monsoon", "Back to school", 6, "pending"]] as const;
const points = [
  { icon: Layers, title: "A workspace for each brand", text: "Shortlists, notes and requests stay apart, so one client never sees another's plans." },
  { icon: UsersRound, title: "Shortlists in bulk", text: "Tick a whole page of results and add it to a campaign in one go." },
  { icon: Clock, title: "Priority approvals", text: "Agency requests go to the front of the review queue." },
  { icon: FileCheck2, title: "Numbers your client can check", text: "Quality score, fake-follower % and the date each record was verified." },
  { icon: Headset, title: "Research on request", text: "Tell our analysts who is missing, and they add creators for your brief." },
];

export default function Page() {
  return (
    <>
      <div className="wrap grid items-center gap-12 pt-14 pb-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pt-20 lg:pb-24">
        <div>
          <PageHero title="One creator database for all your clients">Move from brief to approved list without a spreadsheet, for every brand you manage.</PageHero>
          <div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/book-demo">Book a demo</Link></Button><Button asChild size="lg" variant="outline"><Link href="/pricing">See pricing</Link></Button></div>
        </div>
        <Reveal className="overflow-hidden rounded-2xl border bg-card shadow-[0_24px_64px_-24px_rgba(11,11,15,0.18)]">
          <div className="flex items-center justify-between border-b px-6 py-4"><p className="font-semibold">Banyan Street Media</p><p className="text-small text-muted-foreground">{brands.length} brand workspaces</p></div>
          <ul className="divide-y">{brands.map(([brand, campaign, n, status]) => <li key={brand} className="flex items-center gap-3.5 px-6 py-4"><Avatar name={brand} className="size-10" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{brand}</span><span className="block truncate text-small text-muted-foreground">{campaign}, {n} creators</span></span><StatusChip status={status} /><ChevronRight className="size-4 text-muted-foreground max-sm:hidden" aria-hidden /></li>)}</ul>
        </Reveal>
      </div>
      <Section tone="subtle">
        <Heading title="Made for teams that run many campaigns" />
        <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {points.map(({ icon: Icon, title, text }) => <li key={title}><Icon className="size-[22px] text-primary" strokeWidth={1.75} /><h3 className="mt-4 text-lg leading-snug">{title}</h3><p className="mt-1.5 text-body">{text}</p></li>)}
          <li className="rounded-2xl border bg-card p-6"><h3 className="text-lg">In the Agency plan</h3><ul className="mt-3 space-y-2">{[`${full(agency.credits)} credits a month`, `${agency.seats} team seats`, "Named account manager"].map((t) => <li key={t} className="flex gap-2.5 text-body"><Check className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} /> {t}</li>)}</ul></li>
        </ul>
      </Section>
      <div className="pt-16 lg:pt-24"><Cta title="Bring a live brief to the demo" text="We'll build the shortlist with you, so you leave with something you can use." /></div>
    </>
  );
}
