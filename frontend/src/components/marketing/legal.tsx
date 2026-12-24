import { PageHero } from "@/components/marketing/page-hero";

export function Legal({ title, intro, sections }: { title: string; intro: string; sections: [string, string[]][] }) {
  return (
    <article className="wrap pt-10 pb-14 lg:pt-12 lg:pb-20">
      <PageHero title={title}>{intro}</PageHero>
      <div className="mt-8 max-w-2xl space-y-10">{sections.map(([h, paragraphs]) => <section key={h}><h2 className="text-xl">{h}</h2>{paragraphs.map((p) => <p key={p} className="mt-3 text-body">{p}</p>)}</section>)}</div>
    </article>
  );
}
