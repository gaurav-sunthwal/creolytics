import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarCheck, Gauge, IndianRupee, ShieldCheck, Sparkles } from "lucide-react";
import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { FeatureTabs } from "@/components/marketing/feature-tabs";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { Chat, CountUp, FloatChip, GrowBar } from "@/components/marketing/home-motion";
import { Photo } from "@/components/marketing/photo";
import type { PhotoName } from "@/components/marketing/photos";
import { PricingCards } from "@/components/marketing/pricing";
import { ProfileAnatomy } from "@/components/marketing/profile-anatomy";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { samples } from "@/components/marketing/samples";
import { Eyebrow, Heading, Section } from "@/components/marketing/section";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS } from "@/config/site";
import { CATEGORIES, CITIES } from "@/data/mock/options";
import { inr, num } from "@/lib/format";
import { ratesByBand } from "@/lib/rates";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const reasons = [
  { icon: BadgeCheck, title: "Checked by two people", text: "An analyst adds each creator. Someone else approves the record before you ever see it." },
  { icon: IndianRupee, title: "Rates you can plan with", text: "Reel and story prices, asked of the creator directly, visible before you spend a credit." },
  { icon: CalendarCheck, title: "Numbers that stay fresh", text: "Every record shows its last check, and goes back for another after 60 days." },
  { icon: Gauge, title: "A score for every profile", text: "A fake-follower estimate and a quality score out of 100, so you compare like with like." },
];

const chat = [
  { me: true, text: "Hi! What do you charge for one reel?" },
  { text: "DM for rates" },
  { me: true, text: "This is the DM" },
  { text: "Pls share your budget first" },
];

const problems = [
  ["Nobody says the price", "We ask each creator for their reel and story rates. You see both before you spend anything."],
  ["The followers might not be real", "Every profile carries a fake-follower percentage and a quality score out of 100."],
  ["The number you were given is dead", "Each record shows the day it was last checked, and goes back to be checked again after 60 days."],
];

const steps: { photo: PhotoName; title: string; text: string }[] = [
  { photo: "coast", title: "We message the creator", text: "An analyst reads the public profile, then asks for rates and contact details in DMs." },
  { photo: "mural", title: "Someone else checks it", text: "A second person goes through every record. Odd numbers and wrong rates are sent back." },
  { photo: "lunch", title: "You call, they shoot", text: "Spend a credit, get the phone number and email, and talk to the creator yourself." },
];

const security = [
  ["Two people, every time", "One person adds or requests. Someone else approves."],
  ["No bulk download", "Lists open inside the app, on every plan."],
  ["Your name on every list", "Company name and ID run across each list of contacts."],
  ["Everyone sees only their part", "Analysts see their own entries. Clients see what they unlock."],
  ["Every action is written down", "Unlocks, requests and approvals are kept with a name, time and IP."],
  ["Odd behaviour gets flagged", "Too many unlocks within an hour puts an account under review."],
];

const card = "rounded-[20px] border bg-card p-7 transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-lift sm:p-8";

export default function Home() {
  const bands = ratesByBand(samples, "Fashion");
  const top = Math.max(...bands.map((b) => b.rate));
  const stats = [
    { value: samples.length, label: "verified creators in this demo" },
    { value: CITIES.length, label: "cities, well past the metros" },
    { value: CATEGORIES.length, label: "categories, from finance to food" },
    { value: 60, label: "days at most between re-checks", suffix: "d" },
  ];
  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(45%_55%_at_50%_0%,var(--secondary),transparent_75%)]" />
        <div className="wrap pt-14 text-center lg:pt-20">
          <div className="rise">
            <Link href="/#features" className="focus-ring mx-auto inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-small font-medium text-body transition-colors hover:border-border-strong">
              <span className="relative flex size-2"><span className="absolute inset-0 animate-ping rounded-full bg-sage" /><span className="relative size-2 rounded-full bg-primary" /></span>
              Human-verified creator data for India <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="rise [--d:80ms]">
            <h1 className="mx-auto mt-6 max-w-5xl text-[clamp(2.75rem,1.5rem+5.4vw,5.75rem)] leading-[0.98]">Find the right creators. <span className="animate-shimmer text-brand-gradient">Verified by people,</span> not bots.</h1>
          </div>
          <div className="rise [--d:160ms]">
            <p className="mx-auto mt-6 max-w-xl text-lead text-pretty text-body">Search Instagram creators by city, language and budget, with rates and contacts our team has checked by hand.</p>
          </div>
          <div className="rise mt-8 flex flex-wrap justify-center gap-3 [--d:240ms]">
            <Button asChild size="lg"><Link href="/signup">Get started free</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
          <p className="mt-4 text-small text-muted-foreground">No card required. {FREE_UNLOCKS} free unlocks.</p>
        </div>
        <div className="wrap relative mt-12 pb-8 lg:mt-16">
          <FloatChip className="-top-5 left-[6%]"><BadgeCheck className="size-4.5 text-primary" /> Approved by a second analyst</FloatChip>
          <FloatChip className="-top-5 right-[8%]" delay={0.4}><IndianRupee className="size-4.5 text-primary" /> Reel rate shown upfront</FloatChip>
          <FloatChip className="bottom-3 left-[18%]" delay={0.8}><Sparkles className="size-4.5 text-primary" /> Quality score 91 / 100</FloatChip>
          <div className="frame-brand rise rounded-[32px] p-3 [--d:320ms] sm:p-6 lg:p-10"><HeroPreview /></div>
        </div>
      </section>

      <section className="wrap grid gap-5 pt-20 lg:grid-cols-2 lg:pt-28">
        <Reveal className={cn(card, "flex flex-col")}>
          <Eyebrow>Free profile look-up</Eyebrow>
          <h2 className="display text-[28px] leading-tight">Check any creator before you DM them</h2>
          <p className="mt-2 mb-6 text-body">Instagram, YouTube or X. Paste a handle or a link and see the public numbers.</p>
          <ProfileSearch examples className="mt-auto" />
        </Reveal>
        <Reveal delay={0.08} className={cn(card, "flex flex-col")}>
          <Eyebrow>Reel rate calculator</Eyebrow>
          <h2 className="display text-[28px] leading-tight">Know the going rate before you negotiate</h2>
          <p className="mt-2 text-body">Average price for one Fashion reel, by audience size.</p>
          <table className="mt-5 w-full">
            <caption className="sr-only">Average Fashion reel rate by follower count, sample data</caption>
            <thead className="sr-only"><tr><th>Followers</th><th>Average views</th><th>Compared</th><th>Per reel</th></tr></thead>
            <tbody>
              {bands.map((b, i) => (
                <tr key={b.label} className="border-t *:h-11">
                  <td className="text-[15px] font-medium whitespace-nowrap">{b.label}</td><td className="px-3 text-small text-muted-foreground max-sm:hidden">{num(b.views)} views</td>
                  <td aria-hidden className="w-1/3 max-sm:hidden"><GrowBar percent={Math.max(2, (b.rate / top) * 100)} delay={i * 0.08} /></td>
                  <td className="text-right font-mono text-small">{inr(b.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link href="/free-tools/reel-rate-calculator" className="focus-ring group mt-auto inline-flex w-fit items-center gap-1.5 rounded pt-6 font-medium text-primary">Open the rate calculator <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></Link>
        </Reveal>
      </section>

      <Section id="features">
        <Heading eyebrow="Product" title="From a brief to a list you can call" />
        <FeatureTabs />
      </Section>

      <Section tone="subtle" className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <Eyebrow>Why Creolytics</Eyebrow>
          <h2 className="text-h2">Why brands pick creators with us</h2>
          <p className="mt-4 max-w-sm text-lead text-body">Real people did the checking, so you can spend your time on the campaign.</p>
          <Button asChild variant="dark" className="mt-8"><Link href="/book-demo">Book a demo</Link></Button>
        </Reveal>
        <div className="grid gap-5 sm:grid-cols-2">
          {reasons.map(({ icon: Icon, title, text }, i) => (
            <Reveal key={title} delay={i * 0.06} className={cn(card, "group")}>
              <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"><Icon className="size-5.5" strokeWidth={1.75} /></span>
              <h3 className="mt-6 text-xl tracking-[-0.02em]">{title}</h3>
              <p className="mt-2 text-body">{text}</p>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="frame-brand rounded-[28px] p-6 sm:p-10"><Chat lines={chat} /></div>
        <div>
          <Eyebrow>The problem</Eyebrow>
          <h2 className="text-h2">You have had this conversation</h2>
          <dl className="mt-8 divide-y border-y">
            {problems.map(([t, d]) => <div key={t} className="py-6"><dt className="text-xl font-medium tracking-[-0.02em]">{t}</dt><dd className="mt-1.5 max-w-md text-body">{d}</dd></div>)}
          </dl>
        </div>
      </Section>

      <Section id="profile" tone="subtle">
        <Heading center eyebrow="Every profile" title="What you see on every creator">Enough to decide before you spend a credit. The contact opens when you do.</Heading>
        <ProfileAnatomy />
      </Section>

      <section className="wrap py-16 lg:py-24">
        <dl className="grid grid-cols-2 gap-y-10 border-y py-12 lg:grid-cols-4 lg:divide-x">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end gap-3 px-2 lg:px-8">
              <dt className="max-w-[14rem] text-body">{s.label}</dt>
              <dd className="display text-[clamp(2.75rem,2rem+3vw,4.5rem)] leading-none text-primary"><CountUp value={s.value} suffix={s.suffix} /></dd>
            </div>
          ))}
        </dl>
        <div className="relative mt-10 overflow-hidden mask-x-from-85%">
          <ul aria-label="Cities covered" className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
            {[...CITIES, ...CITIES].map((c, i) => <li key={i} aria-hidden={i >= CITIES.length} className="rounded-full border bg-card px-4 py-2 text-[15px] whitespace-nowrap text-body">{c}</li>)}
          </ul>
        </div>
      </section>

      <section id="how" className="bg-subtle">
        <div className="wrap py-16 lg:py-28">
          <Heading eyebrow="How it works" title="How a creator gets in here" />
          <ol className="mt-10 grid gap-5 md:grid-cols-3 lg:mt-14">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 0.08} className={cn(card, "h-full p-3! sm:p-3!")}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Photo name={s.photo} sizes="(min-width: 768px) 400px, 100vw" decorative className={i === 0 ? "object-[35%_50%]" : undefined} /><span className="absolute top-3 left-3 flex size-9 items-center justify-center rounded-full bg-card font-mono text-sm font-medium">{i + 1}</span></div>
                  <div className="p-4 sm:p-5"><h3 className="text-xl tracking-[-0.02em]">{s.title}</h3><p className="mt-1.5 text-body">{s.text}</p></div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="security" className="relative overflow-hidden bg-deep text-white">
        {/* The same watermark clients see on their lists. */}
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: watermark("Your company CL-0000", "#ffffff", 0.035) }} />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(40%_60%_at_0%_100%,color-mix(in_srgb,var(--sage)_30%,transparent),transparent_70%)]" />
        <div className="wrap relative grid gap-10 py-16 lg:grid-cols-[1fr_1.4fr] lg:gap-20 lg:py-28">
          <div className="lg:sticky lg:top-28 lg:self-start"><Eyebrow className="text-sage">Security</Eyebrow><h2 className="text-h2">Creators trust us with their phone numbers</h2><ShieldCheck className="mt-8 size-14 text-sage" strokeWidth={1.25} /></div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {security.map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.04} className="rounded-[20px] border border-white/10 bg-white/[0.04] p-6 transition-colors hover:bg-white/[0.08]">
                <dt className="text-lg leading-snug font-medium">{t}</dt><dd className="mt-1.5 text-white/70">{d}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap grid gap-5 py-16 lg:grid-cols-2 lg:py-24">
        {[["For brands", "Run your first campaign without an agency. Pick a city and a budget, and message people today.", "Get started free", "/signup"], ["For agencies", "Keep every client's lists apart, and back each pick with numbers they can check.", "See agency features", "/agencies"]].map(([title, text, cta, href], i) => (
          <Reveal key={title} delay={i * 0.08} className={cn(card, "flex flex-col items-start lg:p-12")}>
            <h2 className="text-h2">{title}</h2><p className="mt-3 mb-8 max-w-md text-lead text-body">{text}</p>
            <Button asChild variant={i ? "outline" : "default"} className="mt-auto"><Link href={href}>{cta}</Link></Button>
          </Reveal>
        ))}
      </section>

      <Section id="pricing" tone="subtle">
        <Heading center eyebrow="Pricing" title="Priced in rupees, for Indian brands">Pay monthly in rupees. One credit unlocks one creator, and every plan has every filter.</Heading>
        <div className="mt-8"><PricingCards /></div>
        <p className="mt-8 text-center"><Link href="/pricing" className="focus-ring touch-target inline-flex items-center rounded font-medium text-primary underline-offset-4 hover:underline">Compare plans in detail</Link></p>
      </Section>

      <Faq />
      <Cta />
    </>
  );
}
