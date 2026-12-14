import type { Metadata } from "next";
import { Cta } from "@/components/marketing/cta";
import { PageHero } from "@/components/marketing/page-hero";
import { Section } from "@/components/marketing/section";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "About", description: `Why ${site.name} checks every creator by hand.`, alternates: { canonical: "/about" } };

const beliefs = [
  ["People check better than bots", "A scraper can count followers. It can't ask a creator in Surat what a reel costs this month. Our analysts can, and do."],
  ["Small brands deserve good data", "Most tools are priced in dollars for large teams. We price in rupees, and every plan gets every filter."],
  ["India is more than three cities", "Good creators work in Indore, Kochi and Lucknow, in Marathi, Tamil and Punjabi. Search should find them."],
  ["Creators' details deserve care", "People give us their phone numbers. We hide them, log who opens them, and never offer a download."],
];

export default function Page() {
  return (
    <>
      <div className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24"><PageHero title="We ask creators directly, so you don't have to guess">{`${site.name} is India's human-verified creator database. We started with a simple complaint from brands: nobody could tell them what a reel should cost.`}</PageHero></div>
      <Section tone="subtle">
        <h2 className="text-h2">What we believe</h2>
        <dl className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">{beliefs.map(([t, d]) => <div key={t}><dt className="text-xl font-semibold tracking-[-0.03em]">{t}</dt><dd className="mt-2 max-w-md text-lead text-body">{d}</dd></div>)}</dl>
      </Section>
      <div className="pt-16 lg:pt-24"><Cta /></div>
    </>
  );
}
