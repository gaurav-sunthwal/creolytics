import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { JsonLd } from "@/components/marketing/json-ld";
import { Section } from "@/components/marketing/section";

export const landingFaqs: [string, string][] = [
  ["Where does the data come from?", "Public posts provide the activity and engagement figures. Analysts contact creators to confirm rates and contact details. Profiles distinguish estimated prices from confirmed quotes."],
  ["What if a rate changes?", "Check the verification date on the profile. Confirm the final price and deliverables with the creator before agreeing to a campaign. Use Report incorrect data to flag an outdated quote."],
  ["How do you spot fake followers?", "We check for unusual changes in follower count and differences between views and reactions. Those patterns can have several causes. Review recent posts before drawing conclusions."],
  ["How does the preview compare rates?", "The names, images and figures are examples. We divide each sample reel price by the median views of seven reels and multiply by 1,000. This helps you compare quotes. Future views can vary."],
  ["Can I download the database?", "No. No plan has a bulk download. You can view unlocked creators and approved lists inside the app at any time. This protects creators' contact details."],
  ["How long does a list approval take?", "Our team reviews list requests during working hours, usually within one working day. A clear campaign name and purpose speeds it up."],
  ["Which platforms do you cover?", "Discover focuses on Indian Instagram creators. If you already have a profile link, Look up also supports YouTube and X. LinkedIn profiles open directly on LinkedIn."],
  ["Can I get a refund?", "If a contact detail is wrong when you unlock it, report it and we return the credit after we check. Plan refunds are covered in our terms."],
  ["How do you handle creators' personal data?", "Creators share their details with us for brand enquiries. Contacts are hidden until a paying client unlocks them, and each unlock is logged. A creator can ask to be removed at any time."],
];

export function Faq({ items = landingFaqs, title = "Questions brands ask us", tone }: { items?: [string, string][]; title?: string; tone?: "white" | "subtle" }) {
  return (
    <Section id="faq" tone={tone} className="grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 className="reveal text-h2">{title}</h2>
        <p className="mt-4 text-body">Can&apos;t find your answer? <Link href="/contact" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">Write to us</Link>.</p>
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
