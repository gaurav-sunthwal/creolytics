import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Audiences } from "@/components/marketing/audiences";
import { CreatorBrowser } from "@/components/marketing/creator-browser";
import { CreatorSizes } from "@/components/marketing/creator-sizes";
import { Faq } from "@/components/marketing/faq";
import { FeatureSteps } from "@/components/marketing/feature-steps";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { toolLinks } from "@/components/marketing/links";
import { PlatformHub } from "@/components/marketing/platform-hub";
import { ScrollStage } from "@/components/marketing/scroll-stage";
import { Heading } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS, plans, rupees } from "@/config/site";
import { full } from "@/lib/format";
import { watermark } from "@/lib/watermark";

export const metadata: Metadata = {
  title: { absolute: "Creolytics | Find Indian creators and compare reel rates" },
  description: "Search Indian creators by industry, compare reel views, engagement and rates, and build a shortlist for your next campaign.",
  alternates: { canonical: "/" },
};

const security = [
  ["Every list is approved", "Our team checks each list request before its contacts open."],
  ["No bulk download", "Lists open inside the app, on every plan."],
  ["Your name on every list", "The viewer's own details run across each list of contacts."],
  ["One contact at a time", "Opening the next contact hides the last one."],
  ["Every view is written down", "Who opened what, and when, is kept on record."],
  ["Odd behaviour gets flagged", "Too many unlocks within an hour puts an account under review."],
];

/** The homepage from 17 Dec 2026, reworked on 23 Dec with the owner's go-ahead: motion shows how the product works, and stops. */
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[900px] bg-[radial-gradient(60%_55%_at_50%_0%,var(--secondary-hover),transparent)] opacity-80" />
        <div aria-hidden className="grid-lines absolute inset-0 -z-10 mask-[radial-gradient(75%_65%_at_50%_0%,#000_20%,transparent)]" />
        <div className="wrap pt-10 text-center lg:pt-14">
          <h1 className="mx-auto max-w-5xl text-[clamp(2rem,1.5rem+2.2vw,3.25rem)] leading-[1.08]"><span className="line-up [--d:80ms]"><span>Stop guessing. </span></span><span className="line-up [--d:180ms]"><span>Scale with <span className="text-primary">real&nbsp;insights.</span></span></span></h1>
          <p className="rise mx-auto mt-6 max-w-xl text-lead text-balance text-body [--d:350ms] [--rise:14px]">Find vetted creators, check their audience, and run your whole campaign in one place.</p>
          <div className="rise mt-8 flex flex-wrap justify-center gap-3 [--d:450ms] [--rise:14px]">
            <Button asChild size="lg"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
          <p className="rise mt-4 text-small text-muted-foreground [--d:550ms]">{FREE_UNLOCKS} free credits, no card needed</p>
        </div>
        <div className="rise mx-auto mt-10 w-full max-w-[1248px] px-4 pb-24 [--d:500ms] [--rise:48px] sm:px-6">
          <ScrollStage>
            <div className="rounded-[24px] border border-white bg-white/50 p-2 ring-1 ring-primary/10 sm:rounded-[32px] sm:p-4"><HeroPreview /></div>
          </ScrollStage>
        </div>
      </section>

      <section id="profile" className="lg:pt-6">
        <CreatorBrowser>
          <h2 className="text-h2 text-balance">Fashion, food or fitness, one search away</h2>
          <p className="mt-5 max-w-xl lg:mt-0 text-lead text-pretty text-body">From nano creators with close-knit audiences to names everyone knows. Names stay hidden until you unlock them. The public numbers don&apos;t.</p>
        </CreatorBrowser>
      </section>

      <section className="py-14 lg:py-20">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-20">
          <PlatformHub />
          <div className="reveal">
            <h2 className="text-h2 text-balance">Your creators post everywhere</h2>
            <p className="mt-5 max-w-xl text-lead text-pretty text-body">Our records focus on Instagram creators in India. The free <span className="whitespace-nowrap">look-up</span> also reads public profiles on YouTube, X and LinkedIn.</p>
            <Button asChild size="lg" variant="outline" className="mt-8"><Link href="/free-tools">Try the free look-up</Link></Button>
          </div>
        </div>
      </section>

      <section id="features" className="pb-14 lg:pb-20">
        <div className="wrap">
          <Heading className="reveal" title="From a brief to a phone number, under one roof">Four steps, no spreadsheets and no chain of DMs. Try each one here.</Heading>
          <FeatureSteps />
        </div>
      </section>

      <section className="bg-subtle py-14 lg:py-20">
        <div className="wrap">
          <Heading className="reveal" title="One database, three ways to use it">A brand selling online, an agency with many clients, or a shop trying creators for the first time.</Heading>
          <Audiences />
        </div>
        <div className="wrap pt-14 lg:pt-20">
          <Heading className="reveal mb-12" title="Every kind of creator, already sorted">Filter by audience size, city or language.</Heading>
          <CreatorSizes />
        </div>
      </section>

      <section id="security" className="relative bg-deep text-white">
        {/* The same kind of watermark clients see on their lists. */}
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: watermark("Your company CL-0000", "#ffffff", 0.035) }} />
        <div className="wrap relative grid gap-12 py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-28">
          <div className="reveal lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-h2 text-balance">Creators trust us with their phone numbers</h2>
            <p className="mt-5 max-w-md text-lead text-pretty text-white/70">So the database is built to stay where it is. The faint text behind this section is like the watermark on every client list.</p>
          </div>
          <dl className="grid gap-x-12 sm:grid-cols-2">
            {security.map(([t, d], i) => <div key={t} style={nth(i % 2)} className="reveal border-t border-white/15 py-6"><dt className="text-lg font-medium">{t}</dt><dd className="mt-1.5 text-white/70">{d}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="wrap py-14 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Heading className="reveal" title="Free tools for your next campaign">Work out a fair price or check a public profile, without an account.</Heading>
          <Link href="/free-tools" className="text-link">All free tools</Link>
        </div>
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {toolLinks.map(({ href, icon: Icon, title, text }, i) => (
            <li key={href} style={nth(i)} className="reveal">
              <Link href={href} className="focus-ring group flex h-full flex-col rounded-xl border bg-card p-6 transition-colors hover:border-border-strong">
                <span className="flex size-11 items-center justify-center rounded-lg bg-secondary text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white"><Icon aria-hidden className="size-5" strokeWidth={1.5} /></span>
                <h3 className="mt-6 text-xl">{title}</h3>
                <p className="mt-2 mb-6 text-body">{text}</p>
                <span className="mt-auto font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors group-hover:decoration-primary">Open the tool</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="pricing" className="bg-subtle">
        <div className="wrap grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div className="reveal">
            <h2 className="text-h2">Priced in rupees</h2>
            <ul className="mt-6 space-y-3">
              {[`Start with ${FREE_UNLOCKS} free credits, no card needed`, "One credit unlocks one creator", "Pay by the month or the year"].map((p) => <li key={p} className="flex gap-3 text-lead text-body"><Check aria-hidden className="mt-1.5 size-4 shrink-0 text-primary" strokeWidth={2} />{p}</li>)}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/pricing">See pricing</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/signup">Start free</Link></Button>
            </div>
          </div>
          <div className="reveal overflow-hidden rounded-xl border bg-card" style={nth(1)}>
            <table className="w-full">
              <caption className="sr-only">Plans, priced by the month</caption>
              <thead><tr className="border-b text-left text-small text-muted-foreground *:px-4 *:py-3 *:font-normal sm:*:px-6"><th>Plan</th><th className="text-right">Credits</th><th className="text-right">A month</th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.name} className="border-b transition-colors last:border-0 hover:bg-secondary/50 *:px-4 *:py-5 sm:*:px-6">
                    <th scope="row" className="text-left font-normal"><span className="block text-lg font-medium">{p.name}</span><span className="mt-0.5 block max-w-[16rem] text-small text-pretty text-muted-foreground">{p.blurb}</span></th>
                    <td className="text-right">{full(p.credits)}</td>
                    <td className="text-right font-medium whitespace-nowrap">{rupees(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Faq />

      <section className="opens relative isolate bg-deep py-16 text-center text-white lg:py-24">
        <div aria-hidden className="grid-lines absolute inset-0 -z-10 mask-[radial-gradient(60%_80%_at_50%_100%,#000,transparent)] [--line:rgb(255_255_255/0.1)]" />
        <div className="wrap reveal">
          <h2 className="mx-auto max-w-3xl text-display text-balance">Your next ten creators are already in here</h2>
          <p className="mx-auto mt-5 max-w-lg text-lead text-balance text-white/70">Find them, check them and call them, at a price that fits an Indian marketing budget.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-linen text-deep hover:bg-white"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/5"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}
