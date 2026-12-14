import { Cta } from "@/components/marketing/cta";
import { PageHero } from "@/components/marketing/page-hero";
import { Section } from "@/components/marketing/section";

/** Shared frame for the free tools: intro, the tool itself, then how it works. */
export function ToolPage({ title, intro, notes, children }: { title: string; intro: string; notes: [string, string][]; children: React.ReactNode }) {
  return (
    <>
      <div className="wrap pt-14 pb-16 lg:pt-20 lg:pb-24"><PageHero center title={title}>{intro}</PageHero><div className="mx-auto mt-10 max-w-4xl lg:mt-12">{children}</div></div>
      <Section tone="subtle">
        <h2 className="text-h2">How it works</h2>
        <dl className="mt-10 grid gap-8 md:grid-cols-3">{notes.map(([t, d]) => <div key={t}><dt className="text-lg font-semibold tracking-[-0.03em]">{t}</dt><dd className="mt-1.5 text-body">{d}</dd></div>)}</dl>
      </Section>
      <div className="pt-16 lg:pt-24"><Cta /></div>
    </>
  );
}
