import type { Metadata } from "next";
import { Clock, Mail, MapPin } from "lucide-react";
import { ContactForm } from "@/components/marketing/lead-forms";
import { PageHero } from "@/components/marketing/page-hero";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: `Write to the ${site.name} team.`, alternates: { canonical: "/contact" } };

export default function Page() {
  return (
    <div className="wrap grid gap-12 pt-14 pb-16 lg:grid-cols-2 lg:gap-20 lg:pt-20 lg:pb-24">
      <div>
        <PageHero title="Write to us">Ask about plans, report a wrong record, or ask us to remove your own details.</PageHero>
        <ul className="mt-10 space-y-5">
          {/* TODO add the real office address */}
          {[[Mail, site.supportEmail], [Clock, "Monday to Friday, 10 am to 6 pm IST"], [MapPin, "India"]].map(([Icon, text]) => { const I = Icon as typeof Mail; return <li key={text as string} className="flex items-center gap-3.5"><I className="size-5 text-primary" strokeWidth={1.75} /> {text as string}</li>; })}
        </ul>
      </div>
      <ContactForm />
    </div>
  );
}
