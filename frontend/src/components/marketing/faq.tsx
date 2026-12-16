import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { JsonLd } from "@/components/marketing/json-ld";
import { Section } from "@/components/marketing/section";
import { site } from "@/config/site";

export const landingFaqs: [string, string][] = [
  ["Where does the data come from?", "Our own analysts. They look up public Instagram profiles, then message creators directly to ask for rates and contact details. Nothing is bought from a list."],
  ["How accurate is it?", "If a creator's category is unclear, or the account may belong to a brand, an admin checks it before you can see it. Each record shows the date it was last verified. Records older than 60 days go back to an analyst. If something is wrong, use Report incorrect data on the profile."],
  ["How do you spot fake followers?", "We look at how followers, reel views and engagement fit together. The result is a fake-follower percentage and a quality score out of 100 on every creator. It is an estimate, so use it to compare creators."],
  ["Can I download the database?", "No. No plan has a bulk download. You can view unlocked creators and approved lists inside the app at any time. This protects creators' contact details."],
  ["How long does a list approval take?", "Our team reviews list requests during working hours, usually within one working day. A clear campaign name and purpose speeds it up."],
  ["Which platforms do you cover?", "Instagram, for creators based in India. We would rather do one platform well before adding another."],
  ["Can I get a refund?", "If a contact detail is wrong when you unlock it, report it and we return the credit after we check. Plan refunds are covered in our terms."],
  ["How do you handle creators' personal data?", "Creators share their details with us for brand enquiries. Contacts are hidden until a paying client unlocks them, and each unlock is logged. A creator can ask to be removed at any time."],
];

export function Faq({ items = landingFaqs, title = "Questions brands ask us", tone }: { items?: [string, string][]; title?: string; tone?: "white" | "subtle" }) {
  return (
    <Section id="faq" tone={tone} className="grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 className="text-h2">{title}</h2>
        <p className="mt-4 text-body">Can&apos;t find your answer? <Link href="/contact" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">Write to us</Link> or email {site.supportEmail}.</p>
      </div>
      <Accordion type="single" collapsible className="border-y">
        {items.map(([q, a]) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger className="py-5 text-[17px]">{q}</AccordionTrigger>
            <AccordionContent className="max-w-2xl pb-6 text-base text-body">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Section>
  );
}
