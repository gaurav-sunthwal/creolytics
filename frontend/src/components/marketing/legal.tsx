import { PageHero } from "@/components/marketing/page-hero";

export function Legal({ title, intro, sections }: { title: string; intro: string; sections: [string, string[]][] }) {
  return (
    <article className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24">
      <PageHero title={title}>{intro}</PageHero>
      <p className="mt-6 max-w-2xl rounded-xl border bg-warning-soft px-5 py-4 text-small text-warning">Draft for this demo. A lawyer needs to review it before launch.</p>
      <div className="mt-12 max-w-2xl space-y-10">{sections.map(([h, paragraphs]) => <section key={h}><h2 className="text-xl">{h}</h2>{paragraphs.map((p) => <p key={p} className="mt-3 text-body">{p}</p>)}</section>)}</div>
    </article>
  );
}
