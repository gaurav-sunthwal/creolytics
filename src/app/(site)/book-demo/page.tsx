import type { Metadata } from "next";
import { Check } from "lucide-react";
import { DemoForm } from "@/components/marketing/lead-forms";
import { PageHero } from "@/components/marketing/page-hero";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Book a demo", description: `See ${site.name} with your own campaign brief in a 20-minute call.`, alternates: { canonical: "/book-demo" } };

export default function Page() {
  return (
    <div className="wrap grid gap-12 pt-14 pb-16 lg:grid-cols-2 lg:gap-20 lg:pt-20 lg:pb-24">
      <div>
        <PageHero title="See it with your own brief">Bring a campaign you are planning. In 20 minutes we&apos;ll search for it together.</PageHero>
        <ul className="mt-10 space-y-4">{["A live search for your category, city and budget", "How rates and quality scores are checked", "Which plan fits, and what it costs"].map((t) => <li key={t} className="flex gap-3 text-lead"><Check className="mt-1 size-5 shrink-0 text-primary" /> {t}</li>)}</ul>
      </div>
      <DemoForm />
    </div>
  );
}
