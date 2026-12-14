import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { PageHero } from "@/components/marketing/page-hero";
import { PricingCards } from "@/components/marketing/pricing";
import { Heading, Section } from "@/components/marketing/section";
import { plans, rupees, site, topUps } from "@/config/site";
import { full } from "@/lib/format";

export const metadata: Metadata = { title: "Pricing", description: `${site.name} plans in rupees. Every filter on every plan, and one credit unlocks one creator.`, alternates: { canonical: "/pricing" } };

type Cell = string | boolean;
const compare: [group: string, rows: [label: string, cells: [Cell, Cell, Cell]][]][] = [
  ["Search", [
    ["Every filter, including city tier and language", [true, true, true]],
    ["Quality score and fake-follower %", [true, true, true]],
    ["Reel and story rates before you unlock", [true, true, true]],
    ["Category rate benchmarks", [true, true, true]],
    ["Saved searches", [true, true, true]],
  ]],
  ["Usage", [
    ["Credits a month", plans.map((p) => full(p.credits)) as [string, string, string]],
    ["Team seats", plans.map((p) => String(p.seats)) as [string, string, string]],
    ["Credit top-ups", [true, true, true]],
  ]],
  ["Campaigns", [
    ["Shortlists with notes", [true, true, true]],
    ["Approved list requests", [true, true, true]],
    ["Priority review of requests", [false, true, true]],
    ["A workspace for each brand", [false, false, true]],
    ["Custom research by our analysts", [false, false, true]],
  ]],
  ["Support", [
    ["Email support", [true, true, true]],
    ["Onboarding call", [false, true, true]],
    ["Named account manager", [false, false, true]],
  ]],
];

const faqs: [string, string][] = [
  ["What does one credit buy?", "One creator: full name, handle, email, phone and the analyst's notes. The creator stays unlocked for your account, and you are never charged twice."],
  ["Do unused credits roll over?", "Plan credits reset each month. Top-up credits stay until you use them, as long as your plan is active."],
  ["Can I change plans?", "Yes, at any time from Billing. When you move up, the extra credits are added straight away."],
  ["What happens in the free trial?", "You get 10 unlocks and every filter. We don't ask for a card."],
  ["Do you give GST invoices?", "Yes. Add your company details in Settings and each invoice appears under Billing."],
];

const Value = ({ cell }: { cell: Cell }) =>
  typeof cell === "string" ? <span className="font-mono text-sm">{cell}</span> : cell ? <><Check className="mx-auto size-5 text-primary" aria-hidden /><span className="sr-only">Included</span></> : <><Minus className="mx-auto size-5 text-[#a4a8b3]" aria-hidden /><span className="sr-only">Not included</span></>;

export default function Page() {
  return (
    <>
      <div className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24"><PageHero center title="Simple plans, priced in rupees">Every plan has every filter. You pay for how many creators you unlock.</PageHero><h2 className="sr-only">Plans</h2><div className="mt-8"><PricingCards /></div></div>
      <Section tone="subtle">
        <Heading title="Need a few more credits?">Top up when a campaign gets bigger. No need to change plans.</Heading>
        <ul className="mt-10 grid gap-5 sm:grid-cols-3">
          {topUps.map((t) => <li key={t.credits} className="flex items-baseline justify-between gap-4 rounded-2xl border bg-card p-6"><div><p className="text-xl font-semibold tracking-[-0.03em]">{t.credits} credits</p><p className="mt-1 text-small text-muted-foreground">{t.note}</p></div><p className="font-mono">{rupees(t.price)}</p></li>)}
        </ul>
      </Section>
      <Section>
        <Heading title="Compare plans" />
        <div className="relative mt-10 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[640px]">
            <thead><tr className="border-b *:h-14 *:px-5"><th className="text-left text-small font-medium text-muted-foreground">Feature</th>{plans.map((p) => <th key={p.name} className="w-1/5 text-center font-semibold">{p.name}</th>)}</tr></thead>
            {compare.map(([group, rows]) => (
              <tbody key={group}>
                <tr className="bg-subtle"><th colSpan={4} scope="colgroup" className="h-11 px-5 text-left text-small font-semibold">{group}</th></tr>
                {rows.map(([label, cells]) => <tr key={label} className="border-t *:h-13 *:px-5"><th scope="row" className="text-left font-normal text-body">{label}</th>{cells.map((c, i) => <td key={i} className="text-center"><Value cell={c} /></td>)}</tr>)}
              </tbody>
            ))}
          </table>
        </div>
      </Section>
      <Faq tone="subtle" title="Pricing questions" items={faqs} />
      <div className="pt-16 lg:pt-24"><Cta /></div>
    </>
  );
}
