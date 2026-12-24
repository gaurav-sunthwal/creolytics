import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { PageHero } from "@/components/marketing/page-hero";
import { features } from "@/components/marketing/links";
import { PricingCards } from "@/components/marketing/pricing";
import { Heading, Section } from "@/components/marketing/section";
import { Soon } from "@/components/marketing/soon";
import { plans, site } from "@/config/site";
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
    return { label: f.title, text: f.text, soon: f.soon, cells: plans.map((_, i) => i >= from) };
  })]),
];

const faqs: [string, string][] = [
  ["What does one credit buy?", "One creator: full name, handle, email, phone and the analyst's notes. The creator stays unlocked for your account, and you are never charged twice."],
  ["Do unused credits roll over?", "No. A monthly plan's credits reset each month, and a yearly plan's credits last the year."],
  ["How does paying yearly work?", "You pay once for 12 months, and all 12 months of credits are added at the start."],
  ["Can I change plans?", "Yes. Choose a bigger plan under Billing. To move to a smaller one, write to us from the contact page."],
  ["What do I get for free?", "You get 10 unlocks. We don't ask for a card."],
  ["Do you give GST invoices?", "Yes. Add your company details in Settings and each invoice appears under Billing."],
];

const Value = ({ cell }: { cell: Cell }) =>
  typeof cell === "string" ? <span className="font-mono text-sm">{cell}</span> : cell ? <><Check className="mx-auto size-5 text-primary" aria-hidden /><span className="sr-only">Included</span></> : <><Minus className="mx-auto size-5 text-[#a4a8b3]" aria-hidden /><span className="sr-only">Not included</span></>;

export default function Page() {
  return (
    <>
      <div className="wrap pt-10 pb-14 lg:pt-12 lg:pb-20"><PageHero center title="Find the right plan for your brand">Start free. Move up when you need more creators and bigger campaigns.</PageHero><h2 className="sr-only">Plans</h2><div className="mt-8"><PricingCards /></div></div>
      <Section id="compare" tone="subtle">
        <Heading title="Compare plans" />
        <div className="relative mt-10 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[760px]">
            <thead><tr className="border-b *:h-14 *:px-5"><th className="text-left text-small font-medium text-muted-foreground">Feature</th>{plans.map((p) => <th key={p.name} className="w-[15%] text-center font-semibold">{p.name}</th>)}</tr></thead>
            {compare.map(([group, rows]) => (
              <tbody key={group}>
                <tr className="bg-subtle"><th colSpan={plans.length + 1} scope="colgroup" className="h-11 px-5 text-left text-small font-semibold">{group}</th></tr>
                {rows.map(({ label, text, soon, cells }) => <tr key={label} className="border-t *:h-13 *:px-5 *:py-3"><th scope="row" className="text-left font-normal"><span className="flex items-center gap-2 font-medium">{label}{soon && <Soon />}</span>{text && <span className="block text-small text-body">{text}</span>}</th>{cells.map((c, i) => <td key={i} className="text-center"><Value cell={c} /></td>)}</tr>)}
              </tbody>
            ))}
          </table>
        </div>
      </Section>
      <Faq title="Pricing questions" items={faqs} />
      <div className="pt-12 lg:pt-16"><Cta /></div>
    </>
  );
}
