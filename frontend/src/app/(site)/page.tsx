import { editorial } from "@/components/marketing/editorial";
import styles from "./home.module.css";
import type { Metadata } from "next";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { CreatorStory } from "@/components/marketing/creator-story";
import { Faq } from "@/components/marketing/faq";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { PlatformLookup } from "@/components/marketing/platform-hub";
import { StepsScroll, type Step } from "@/components/marketing/steps-scroll";
import { toolLinks } from "@/components/marketing/links";
import { GoArrow } from "@/components/marketing/go-arrow";
import { CampaignExamples } from "@/components/marketing/campaign-examples";
import { ApproveVisual, DiscoverVisual, DealVisual, VerifyVisual } from "@/components/marketing/visuals";
import { Button } from "@/components/ui/button";
import { plans, rupees } from "@/config/site";

export const metadata: Metadata = {
  title: { absolute: "Creolytics | Find Indian creators and compare reel rates" },
  description: "Search Indian creators by industry, compare reel views, engagement and rates, and build a shortlist for your next campaign.",
  alternates: { canonical: "/" },
};

const workflow: Step[] = [
  { label: "Find", title: "Start with your industry", text: "Choose a category and follower range. Narrow the list by language, typical views and price per reel.", link: ["Try the discovery preview", "#profile"], visual: <DiscoverVisual /> },
  { label: "Check", title: "See where the numbers come from", text: "Public posts tell you about views and engagement. Analysts ask creators to confirm their rates and contact details. Estimated prices carry an estimate label.", link: ["How we check creators", "/about"], visual: <VerifyVisual /> },
  { label: "Contact", title: "Reach your shortlist", text: "Save creators for a campaign. With Plus, unlock individual profiles or request approval for a list. Try opening one example contact at a time.", link: ["How we protect contacts", "#security"], visual: <ApproveVisual /> },
  { label: "Deal", title: "Take a deal from offer to approval", text: "With Max, agree on a fee, keep messages with the brief and review drafts in one place. Walk through a sample deal with Isha.", link: ["See Max in a demo", "/book-demo"], visual: <DealVisual /> },
];

const benefits = [
  "Explore creator profiles and public performance metrics.",
  "Compare rate cards, unlock contacts and send campaign briefs.",
  "Manage offers, conversations, agreements and approvals with your team.",
];

export default function Home() {
  return (
    <div className={`${editorial.variable} ${styles.home}`}>
      <HeroPreview />

      <section id="lookup" aria-labelledby="platforms" className="bg-[#f4f7f2]">
        <div className="wrap pt-8 pb-16 lg:pt-14 lg:pb-24">
          <PlatformLookup />
        </div>
      </section>

      <CampaignExamples />

      <section id="features" className="bg-[#092f29] text-white">
        <div className="wrap py-16 lg:py-24">
          <h2 className="reveal mb-9 text-center lg:mb-14">From first search to <em>signed deal</em></h2>
          <StepsScroll steps={workflow} />
          <div id="security" className="mt-12 flex items-start gap-4 border-t border-white/20 pt-7 text-white/80 lg:mt-16">
            <LockKeyhole className="mt-1 shrink-0 text-[#d3f2bf]" size={21} />
            <p className="max-w-3xl text-pretty"><strong className="font-medium text-white">Contact details stay private.</strong> Only clients with an unlock or approved list can view them. Each view is logged, and opening another contact hides the last one. <Link href="/privacy" className="text-[#d3f2bf] underline underline-offset-4">Privacy policy</Link></p>
          </div>
        </div>
      </section>

      <CreatorStory />

      <section id="pricing" className="wrap py-16 lg:py-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <h2 className="reveal max-w-3xl">Plans for brands <br />and <em>agencies</em></h2>
          <Button asChild size="lg"><Link href="/pricing">Compare plans<GoArrow /></Link></Button>
        </div>
        <ul className="divide-y divide-black/20 border-y border-black/20">
          {plans.map((p, i) => (
            <li key={p.name} className="reveal grid items-center gap-y-3 py-6 max-md:grid-cols-2 md:grid-cols-[1fr_2fr_1fr] md:gap-12 md:py-9" style={{ "--i": i } as React.CSSProperties}>
              <h3 className="text-3xl font-medium tracking-tight md:text-5xl">{p.name}</h3>
              <p className="max-w-lg text-lead text-body max-md:order-last max-md:col-span-2">{benefits[i]}</p>
              <p className="text-right text-xl font-medium tracking-tight md:text-3xl">{rupees(p.price)}{p.price !== null && p.price > 0 && <span className="block text-sm font-normal tracking-normal text-body">per month</span>}</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-1">
          <h3 className="mr-auto text-xl max-sm:w-full">Free creator tools</h3>
          {toolLinks.map(({ href, icon: Icon, title }) => (
            <Link key={href} href={href} className="focus-ring inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline">
              <Icon size={18} />{title}<ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </section>

      <Faq tone="subtle" title="Common questions" />

      <section className={styles.close}>
        <div className="wrap relative py-20 text-center lg:py-32">
          <h2 className="reveal">Who’s in your <em>next campaign?</em></h2>
          <p className="mt-5 text-lead text-white/80">Explore Indian Instagram creators or bring your brief to a demo.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-[#d3f2bf] text-deep hover:bg-white"><Link href="/signup">Start free<GoArrow /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
