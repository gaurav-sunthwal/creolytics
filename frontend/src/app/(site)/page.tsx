import type { Metadata } from "next";
import styles from "./home.module.css";
import Link from "next/link";
import { Check, MapPin } from "lucide-react";
import { AudienceDots } from "@/components/marketing/audience-dots";
import { CreatorBrowser } from "@/components/marketing/creator-browser";
import { CreatorStory } from "@/components/marketing/creator-story";
import { Faq } from "@/components/marketing/faq";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { ScrollStage } from "@/components/marketing/scroll-stage";
import { StepsScroll, type Step } from "@/components/marketing/steps-scroll";
import { PlatformHub } from "@/components/marketing/platform-hub";
import { toolLinks } from "@/components/marketing/links";
import { PixelEdge } from "@/components/marketing/pixel-edge";
import { CampaignExamples } from "@/components/marketing/campaign-examples";
import { ApproveVisual, DiscoverVisual, ShortlistVisual, VerifyVisual } from "@/components/marketing/visuals";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS, plans, rupees } from "@/config/site";
import { CITIES } from "@/config/options";
import { full } from "@/lib/format";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const workflow: Step[] = [
  { title: "Find creators by city, language and budget", text: "Type what you need the way you'd brief a colleague. Filters cover tier 2 cities and regional languages too.", link: ["Start searching", "/signup"], visual: <DiscoverVisual /> },
  { title: "Check the record before you pay", text: "An analyst asks each creator for rates and contacts in DMs. If anything is unclear, an admin checks the record before brands can see it.", link: ["How we check creators", "/about"], visual: <VerifyVisual /> },
  { title: "Plan the campaign in a shortlist", text: "One list per campaign, with notes for your team. The total cost updates as you add or drop creators.", link: ["See it in a demo", "/book-demo"], visual: <ShortlistVisual /> },
  { title: "Get the list approved, then call", text: "Request the full list once your team agrees. Your team can then view each contact, one at a time.", link: ["How we keep contacts safe", "/#security"], visual: <ApproveVisual /> },
];

const security = [
  ["Every list is approved", "Our team checks each list request before its contacts open."],
  ["No bulk download", "Lists open inside the app, on every plan."],
  ["Your name on every list", "Your name, number and user ID run faintly across each list of contacts."],
  ["Everyone sees only their part", "Analysts see their own entries. Clients see what they unlock."],
  ["Every action is written down", "Unlocks, requests and approvals are kept with a name, time and IP."],
  ["Odd behaviour gets flagged", "Too many unlocks within an hour puts an account under review."],
];

const pricingPoints = [`Start with ${FREE_UNLOCKS} free unlocks, no card needed`, "One credit unlocks one creator's phone and email"];

const h2 = "poster text-[clamp(2.75rem,1.75rem+4.4vw,5.5rem)]";

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <div className="relative pt-14 pb-[34vw] text-center sm:pt-18 sm:pb-[21vw] lg:pt-20 lg:pb-44">
          <div aria-hidden className={styles.scene} />
          <div className="wrap">
            <h1 className="text-[clamp(1.75rem,9.2vw,5.75rem)] leading-[1.02] tracking-[-0.055em] text-deep sm:text-[clamp(3rem,6.4vw,5.75rem)]">
              <span className="block">Find the right creators</span>
              <span className="block">for your brand</span>
            </h1>
            <p className="mx-auto mt-6 max-w-[35rem] text-lead text-balance text-deep/85">Discover Instagram creators across India. Compare reel rates, check engagement and get contact details verified by our team.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="max-sm:px-4"><Link href="/signup">Get started free</Link></Button>
              <Button asChild size="lg" variant="outline" className="max-sm:px-4"><Link href="/book-demo">Book a demo</Link></Button>
            </div>
            <p className="mt-4 text-small text-deep/80">{FREE_UNLOCKS} free unlocks. No card required.</p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[1216px] px-3 pb-16 sm:px-8 lg:pb-24">
          <ScrollStage>
            <div className="rounded-[32px] border border-white/80 bg-white/45 p-2 backdrop-blur-md sm:p-3"><HeroPreview /></div>
          </ScrollStage>
          <p className="mt-6 text-center text-small text-muted-foreground">These creators and contacts are examples. Sign up to search the full database.</p>
        </div>
      </section>

      <section aria-label="Cities" className="border-y bg-subtle py-10">
        <p className="wrap text-center text-small text-muted-foreground">Find creators across {CITIES.length} Indian cities</p>
        <div className="mt-6 overflow-hidden mask-x-from-85%">
          <ul className="flex w-max motion-safe:animate-marquee gap-3 motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:[&>li[aria-hidden=true]]:hidden hover:[animation-play-state:paused]">
            {[...CITIES, ...CITIES].map((c, i) => (
              <li key={i} aria-hidden={i >= CITIES.length} className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-[15px] whitespace-nowrap text-body">
                <MapPin aria-hidden className="size-3.5 text-sage" />{c}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="profile" className="overflow-hidden py-20 lg:py-28">
        <div className="wrap mb-12 text-center">
          <h2 className={cn(h2, "mx-auto max-w-4xl")}>Creators for every niche</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lead text-body">Explore six categories. When you search, you can compare rates and engagement before you unlock a name.</p>
        </div>
        <CreatorBrowser />
      </section>

      <section aria-labelledby="platforms" className="bg-subtle py-20 lg:py-24">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <PlatformHub />
          <div>
            <h2 id="platforms" className={h2}>Start with an Instagram profile</h2>
            <p className="mt-6 max-w-xl text-lead text-body">Planning a campaign across platforms? Check public profiles on Instagram, YouTube and X with our free lookup tool.</p>
            <ProfileSearch examples className="mt-8" />
          </div>
        </div>
      </section>

      <section id="features" className="py-20 lg:py-32">
        <div className="wrap">
          <div className="max-w-3xl">
            <h2 className={h2}>From campaign brief to first call</h2>
            <p className="mt-6 max-w-xl text-lead text-body">See how your team can find creators, agree on a budget and get in touch.</p>
          </div>
          <div className="mt-16 lg:mt-8"><StepsScroll steps={workflow} /></div>
        </div>
      </section>

      <CreatorStory />
      <AudienceDots />
      <CampaignExamples />

      <section id="security" className="relative bg-deep text-white">
        {/* Like the watermark over contact lists, which carries the viewer's own details. */}
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: watermark("Your name\nYour number\nYour user ID", "#ffffff", 0.035) }} />
        <div className="wrap relative grid gap-12 py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-28">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className={h2}>Creators trust us with their phone numbers</h2>
            <p className="mt-6 max-w-sm text-white/65">So the database is built to stay where it is. Contacts show one at a time, and every contact list carries a faint watermark with the viewer&apos;s name, number and user ID, like the one behind this section.</p>
          </div>
          <dl className="grid gap-x-12 sm:grid-cols-2">
            {security.map(([t, d]) => <div key={t} className="border-t border-white/15 py-6"><dt className="text-lg font-medium">{t}</dt><dd className="mt-1.5 text-white/65">{d}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="wrap py-20 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <h2 className={h2}>Free tools for your next campaign</h2>
            <p className="mt-6 text-lead text-body">Work out a fair price or check an Instagram, YouTube or X profile, without an account.</p>
          </div>
          <Link href="/free-tools" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">All free tools</Link>
        </div>

        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {toolLinks.map(({ href, icon: Icon, title, text }) => (
            <li key={href}>
              <Link href={href} className="focus-ring group flex h-full flex-col rounded-[24px] border bg-card p-6 transition-colors hover:border-border-strong">
                <Icon className="size-5 text-primary" strokeWidth={1.5} />
                <h3 className="mt-10 text-xl">{title}</h3>
                <p className="mt-2 text-body">{text}</p>
                <span className="mt-6 font-medium text-primary group-hover:underline group-hover:underline-offset-4">Open the tool</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="pricing" className="bg-subtle">
        <div className="wrap grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div>
            <h2 className={h2}>Priced in rupees</h2>
            <ul className="mt-8 space-y-3">
              {pricingPoints.map((p) => <li key={p} className="flex gap-3 text-lead text-body"><Check className="mt-1.5 size-4.5 shrink-0 text-primary" strokeWidth={2} />{p}</li>)}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/pricing">See pricing</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/signup">Start free</Link></Button>
            </div>
          </div>
          <div className="min-w-0 rounded-[24px] bg-raised p-2 sm:p-4">
            <table className="w-full overflow-hidden rounded-2xl bg-card max-sm:text-sm">
              <caption className="sr-only">Plans</caption>
              <thead><tr className="border-b text-left text-small text-muted-foreground *:px-2 *:py-3.5 sm:*:px-5 *:font-normal"><th>Plan</th><th className="text-right">Credits</th><th className="text-right max-sm:hidden">Seats</th><th className="text-right">Price</th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.name} className="border-b last:border-0 *:px-2 *:py-5 sm:*:px-5">
                    <td><p className="font-medium">{p.name}</p><p className="mt-0.5 max-w-[16rem] text-small text-muted-foreground">{p.blurb}</p></td>
                    <td className="text-right tabular-nums">{full(p.credits)}</td>
                    <td className="text-right tabular-nums max-sm:hidden">{p.seats}</td>
                    <td className="text-right whitespace-nowrap">{rupees(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Faq />

      <PixelEdge tile="var(--deep)" className="bg-background" />
      <section className="overflow-hidden bg-deep pt-16 pb-16 text-center text-white lg:pt-24">
        <div className="wrap">
          <h2 className="poster mx-auto max-w-5xl text-[clamp(3rem,1.5rem+6vw,7.5rem)]">Find your next ten creators</h2>
          <p className="mx-auto mt-6 max-w-lg text-lead text-white/70">Find them, check them and call them, at a price that fits an Indian marketing budget.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-linen text-deep hover:bg-white"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/5"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}
