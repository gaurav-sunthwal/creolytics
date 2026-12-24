import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { PageHero } from "@/components/marketing/page-hero";
import { Section } from "@/components/marketing/section";
import { site } from "@/config/site";

/** Shared frame for the free tools: intro, the tool itself, how it works, then the questions people search for. */
export function ToolPage({ title, intro, path, notes, faqs, children }: { title: string; intro: string; path: string; notes: [string, string][]; faqs: [string, string][]; children: React.ReactNode }) {
  const url = `${site.url}${path}`;
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebApplication", name: title, url, description: intro, applicationCategory: "BusinessApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, publisher: { "@id": `${site.url}/#org` } },
          { "@type": "BreadcrumbList", itemListElement: [["Home", site.url], ["Free tools", `${site.url}/free-tools`], [title, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
        ],
      }} />
      <div className="wrap pt-10 pb-14 lg:pt-12 lg:pb-20"><PageHero center title={title}>{intro}</PageHero><div className="mx-auto mt-10 max-w-4xl lg:mt-12">{children}</div></div>
      <Section tone="subtle">
        <h2 className="text-h2">How it works</h2>
        <dl className="mt-10 grid gap-8 md:grid-cols-3">{notes.map(([t, d]) => <div key={t}><dt className="text-lg font-semibold tracking-[-0.03em]">{t}</dt><dd className="mt-1.5 text-body">{d}</dd></div>)}</dl>
      </Section>
      <Faq title={`${title}: common questions`} items={faqs} />
      <div className="pt-12 lg:pt-16"><Cta /></div>
    </>
  );
}
