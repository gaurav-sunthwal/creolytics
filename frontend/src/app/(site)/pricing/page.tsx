import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { PageHero } from "@/components/marketing/page-hero";
import { features } from "@/components/marketing/links";
import { PricingCards } from "@/components/marketing/pricing";
import { Heading, Section } from "@/components/marketing/section";
import { Soon } from "@/components/marketing/soon";
import { plans, rupees, site, topUps } from "@/config/site";
import { full } from "@/lib/format";

export const metadata: Metadata = { title: "Pricing", description: `${site.name} plans in rupees. Start free, and one credit unlocks one creator.`, alternates: { canonical: "/pricing" } };

type Cell = string | boolean;
const compare: [group: string, rows: { label: string; text?: string; soon?: boolean; cells: Cell[] }[]][] = [
  ["Usage", [
    { label: "Credits", cells: plans.map((p) => (p.price === 0 ? `${full(p.credits)} to start` : `${full(p.credits)} a month`)) },
    { label: "Team seats", cells: plans.map((p) => String(p.seats)) },
  ]],
  // Each plan has everything in the ones before it.
  ...features.map(([group, items]): (typeof compare)[number] => [group, items.map((f) => {
    const from = plans.findIndex((p) => p.name === f.plan);
    return { label: f.title, text: f.text, soon: f.soon, cells: plans.map((_, i) => (f.limited && i === 0 ? "Limited" : i >= from)) };
  })]),
];

const faqs: [string, string][] = [
  ["What does one credit buy?", "One creator: full name, handle, email, phone and the analyst's notes. The creator stays unlocked for your account, and you are never charged twice."],
  ["Do unused credits roll over?", "Plan credits reset each month. Top-up credits stay until you use them, as long as your plan is active."],
  ["Can I change plans?", "Yes, at any time from Billing. When you move up, the extra credits are added straight away."],
  ["What do I get for free?", "You get 10 unlocks. We don't ask for a card."],
  ["Do you give GST invoices?", "Yes. Add your company details in Settings and each invoice appears under Billing."],
];

const Value = ({ cell }: { cell: Cell }) =>
  typeof cell === "string" ? <span className="font-mono text-sm">{cell}</span> : cell ? <><Check className="mx-auto size-5 text-primary" aria-hidden /><span className="sr-only">Included</span></> : <><Minus className="mx-auto size-5 text-[#a4a8b3]" aria-hidden /><span className="sr-only">Not included</span></>;

export default function Page() {
  return (
    <>
      <div className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24"><PageHero center title="Simple plans, priced in rupees">Start free. Move up when you need more creators and bigger campaigns.</PageHero><h2 className="sr-only">Plans</h2><div className="mt-8"><PricingCards /></div></div>
      {topUps.every((t) => t.price !== null) && <Section tone="subtle">
        <Heading title="Need a few more credits?">Top up when a campaign gets bigger. No need to change plans.</Heading>
        <ul className="mt-10 grid gap-5 sm:grid-cols-3">
          {topUps.map((t) => <li key={t.credits} className="flex items-baseline justify-between gap-4 rounded-2xl border bg-card p-6"><div><p className="text-xl font-semibold tracking-[-0.03em]">{t.credits} credits</p><p className="mt-1 text-small text-muted-foreground">{t.note}</p></div><p className="font-mono">{rupees(t.price)}</p></li>)}
        </ul>
      </Section>}
      <Section id="compare" tone="subtle">
        <Heading title="Compare plans" />
        <div className="relative mt-10 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[640px]">
            <thead><tr className="border-b *:h-14 *:px-5"><th className="text-left text-small font-medium text-muted-foreground">Feature</th>{plans.map((p) => <th key={p.name} className="w-1/5 text-center font-semibold">{p.name}</th>)}</tr></thead>
            {compare.map(([group, rows]) => (
              <tbody key={group}>
                <tr className="bg-subtle"><th colSpan={4} scope="colgroup" className="h-11 px-5 text-left text-small font-semibold">{group}</th></tr>
                {rows.map(({ label, text, soon, cells }) => <tr key={label} className="border-t *:h-13 *:px-5 *:py-3"><th scope="row" className="text-left font-normal"><span className="flex items-center gap-2 font-medium">{label}{soon && <Soon />}</span>{text && <span className="block text-small text-body">{text}</span>}</th>{cells.map((c, i) => <td key={i} className="text-center"><Value cell={c} /></td>)}</tr>)}
              </tbody>
            ))}
          </table>
        </div>
      </Section>
      <Faq title="Pricing questions" items={faqs} />
      <div className="pt-16 lg:pt-24"><Cta /></div>
    </>
  );
}
