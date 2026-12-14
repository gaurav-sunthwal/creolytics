import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/components/marketing/cta";
import { Faq } from "@/components/marketing/faq";
import { FeatureTabs } from "@/components/marketing/feature-tabs";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { Photo, PriceTag } from "@/components/marketing/photo";
import type { PhotoName } from "@/components/marketing/photos";
import { PricingCards } from "@/components/marketing/pricing";
import { ProfileAnatomy } from "@/components/marketing/profile-anatomy";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { ReelWall } from "@/components/marketing/reel-wall";
import { samples } from "@/components/marketing/samples";
import { Heading, Section } from "@/components/marketing/section";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS } from "@/config/site";
import { CITIES } from "@/data/mock/options";
import { inr, num } from "@/lib/format";
import { ratesByBand } from "@/lib/rates";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// What a creator with 25K to 50K followers charges in each category, from the sample data.
const rate = (category: string) => ratesByBand(samples, category).find((b) => b.label === "25K to 50K")!.rate;
const reels: { photo: PhotoName; category: string; focus?: string }[] = [
  { photo: "wedding", category: "Fashion", focus: "object-[78%_50%]" },
  { photo: "kheer", category: "Food" },
  { photo: "yoga", category: "Fitness", focus: "object-[56%_50%]" },
  { photo: "henna", category: "Lifestyle", focus: "object-[64%_50%]" },
  { photo: "kerala", category: "Travel", focus: "object-[50%_50%]" },
  { photo: "palette", category: "Beauty", focus: "object-[35%_50%]" },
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

function Bubble({ me, children }: { me?: boolean; children: string }) {
  return <p className={cn("w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug", me ? "ml-auto rounded-br-md bg-primary text-white" : "rounded-bl-md bg-white text-foreground")}><span className="sr-only">{me ? "Brand: " : "Creator: "}</span>{children}</p>;
}

export default function Home() {
  const bands = ratesByBand(samples, "Fashion");
  const top = Math.max(...bands.map((b) => b.rate));
  return (
    <>
      <section className="overflow-hidden pt-9 pb-4 lg:pt-11">
        <div className="wrap mb-8">
          <h1 className="text-[clamp(2.875rem,1.4rem+6.1vw,6.75rem)] leading-[0.92]">Find the right creators. <span className="lg:block">Verified by people, not bots.</span></h1>
          <div className="mt-6 grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_1.4fr]">
            <p className="max-w-lg text-lead text-pretty text-body">Look up any creator on Instagram, YouTube or X. Then search ours by city, language and budget, with rates and contacts our team has checked.</p>
            <ProfileSearch examples />
          </div>
        </div>
        <ReelWall reels={reels.map((r) => ({ ...r, rate: rate(r.category) }))} />
        <p className="wrap mt-4 flex flex-wrap justify-between gap-x-6 gap-y-1 text-small text-muted-foreground"><span>Sample prices for creators with 25K to 50K followers</span><span>No card required. {FREE_UNLOCKS} free unlocks.</span></p>
      </section>

      <section className="wrap grid gap-10 py-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-28">
        <div className="relative min-h-[520px] overflow-hidden rounded-xl lg:min-h-[640px]">
          <Photo name="chai" sizes="(min-width: 1024px) 660px, 100vw" className="object-[70%_50%]" />
          <Reveal className="absolute inset-x-4 bottom-4 space-y-2 sm:inset-x-8 sm:bottom-8">
            <Bubble me>Hi! What do you charge for one reel?</Bubble>
            <Bubble>DM for rates</Bubble>
            <Bubble me>This is the DM</Bubble>
            <Bubble>Pls share your budget first</Bubble>
          </Reveal>
        </div>
        <div className="self-center">
          <h2 className="text-h2">You have had this conversation</h2>
          <dl className="mt-8 divide-y border-y">
            {problems.map(([t, d]) => <div key={t} className="py-6"><dt className="text-xl font-semibold tracking-[-0.02em]">{t}</dt><dd className="mt-1.5 max-w-md text-body">{d}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <Photo name="tassels" sizes="100vw" decorative />
        <div className="wrap relative py-14 lg:py-24">
          <div className="mb-6 w-fit rounded-xl bg-white px-6 py-5 lg:mb-8 lg:px-8 lg:py-6"><h2 className="max-w-xl text-h2">Just type who you need</h2><p className="mt-2 text-body">This one works. Try your own city or category.</p></div>
          <HeroPreview />
        </div>
      </section>

      <Section id="features">
        <Heading title="From a brief to a list you can call" />
        <FeatureTabs />
      </Section>

      <Section id="profile" tone="subtle">
        <Heading center title="What you see on every creator">Enough to decide before you spend a credit. The contact opens when you do.</Heading>
        <ProfileAnatomy />
      </Section>

      <section className="wrap grid gap-10 py-16 lg:grid-cols-[1fr_1.25fr] lg:gap-16 lg:py-28">
        <div className="grid grid-cols-[1fr_0.8fr] items-end gap-3">
          <figure><div className="relative aspect-[3/5] overflow-hidden rounded-xl"><Photo name="fabric" sizes="(min-width: 1024px) 300px, 55vw" /></div><figcaption className="mt-2 text-small text-muted-foreground">Textile shop, Jaipur</figcaption></figure>
          <figure><div className="relative aspect-[3/4] overflow-hidden rounded-xl"><Photo name="cart" sizes="(min-width: 1024px) 240px, 45vw" /></div><figcaption className="mt-2 text-small text-muted-foreground">Vegetable cart, Mumbai</figcaption></figure>
        </div>
        <div className="self-center">
          <h2 className="text-h2">{CITIES.length} cities, not three</h2>
          <p className="mt-4 max-w-lg text-lead text-body">Creators who speak Marathi, Tamil, Malayalam or Punjabi to people in their own city. Here is how many are in this demo.</p>
          <ul className="display mt-8 flex flex-wrap gap-x-6 gap-y-1 text-[clamp(1.75rem,1.2rem+2vw,2.875rem)] leading-[1.15]">
            {CITIES.map((c) => <li key={c} className="whitespace-nowrap">{c}<sup className="ml-1 font-sans text-sm font-medium tracking-normal text-primary"><span className="sr-only">: </span>{samples.filter((s) => s.city === c).length}</sup></li>)}
          </ul>
        </div>
      </section>

      <section id="how" className="bg-subtle">
        <div className="wrap py-16 lg:py-28">
          <Heading title="How a creator gets in here" />
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-5 lg:mt-14">
            {steps.map((s, i) => (
              <li key={s.title} className={cn(i === 1 && "md:mt-16", i === 2 && "md:mt-32")}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl"><Photo name={s.photo} sizes="(min-width: 768px) 400px, 100vw" decorative className={i === 0 ? "object-[35%_50%]" : undefined} /></div>
                <h3 className="display mt-5 text-[28px] leading-tight">{s.title}</h3>
                <p className="mt-1.5 max-w-sm text-body">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <Photo name="laddu" sizes="100vw" decorative />
        <div className="wrap relative py-14 lg:py-28">
          <div className="max-w-2xl rounded-xl bg-white p-6 sm:p-10">
            <h2 className="text-h2">Know the going rate before you negotiate</h2>
            <p className="mt-3 text-body">Average price for one Fashion reel, by audience size.</p>
            <table className="mt-7 w-full">
              <caption className="sr-only">Average Fashion reel rate by follower count, sample data</caption>
              <thead className="sr-only"><tr><th>Followers</th><th>Average views</th><th>Compared</th><th>Per reel</th></tr></thead>
              <tbody>
                {bands.map((b) => (
                  <tr key={b.label} className="border-t *:h-13">
                    <td className="font-medium whitespace-nowrap">{b.label}</td><td className="px-4 text-small text-muted-foreground max-sm:hidden">{num(b.views)} views</td>
                    <td aria-hidden className="w-1/3 max-sm:hidden"><span className="block h-2 rounded-r bg-primary" style={{ width: `${Math.max(2, (b.rate / top) * 100)}%` }} /></td>
                    <td className="text-right font-medium tabular-nums">{inr(b.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t pt-6"><Button asChild variant="dark"><Link href="/free-tools/reel-rate-calculator">Open the rate calculator</Link></Button><span className="text-small text-muted-foreground">Sample data from this demo</span></div>
          </div>
          <PriceTag note="one Fashion reel, 50K to 1L" className="absolute top-1/2 right-[12%] scale-150 max-xl:hidden">{inr(bands[2].rate)}</PriceTag>
        </div>
      </section>

      <section id="security" className="relative bg-dark text-white">
        {/* The same watermark clients see on their lists. */}
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: watermark("Your company CL-0000", "#ffffff", 0.035) }} />
        <div className="wrap relative grid gap-10 py-16 lg:grid-cols-[1fr_1.4fr] lg:gap-20 lg:py-28">
          <div><h2 className="text-h2 lg:sticky lg:top-28">Creators trust us with their phone numbers</h2></div>
          <dl className="divide-y divide-white/15 border-y border-white/15">
            {security.map(([t, d]) => <div key={t} className="grid gap-1 py-5 sm:grid-cols-2 sm:gap-8"><dt className="text-lg leading-snug font-medium">{t}</dt><dd className="text-white/70">{d}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="wrap grid lg:grid-cols-2 lg:divide-x">
        {[["For brands", "Run your first campaign without an agency. Pick a city and a budget, and message people today.", "Start free trial", "/signup"], ["For agencies", "Keep every client's lists apart, and back each pick with numbers they can check.", "See agency features", "/agencies"]].map(([title, text, cta, href], i) => (
          <div key={title} className={cn("flex flex-col items-start py-14 lg:py-24", i ? "border-t lg:border-t-0 lg:pl-16" : "lg:pr-16")}>
            <h2 className="text-h2">{title}</h2><p className="mt-3 mb-7 max-w-md text-lead text-body">{text}</p><Button asChild variant="outline" className="mt-auto"><Link href={href}>{cta}</Link></Button>
          </div>
        ))}
      </section>

      <Section id="pricing" tone="subtle">
        <Heading center title="Priced in rupees, for Indian brands">Pay monthly in rupees. One credit unlocks one creator, and every plan has every filter.</Heading>
        <div className="mt-8"><PricingCards /></div>
        <p className="mt-8 text-center"><Link href="/pricing" className="focus-ring touch-target inline-flex items-center rounded font-medium text-primary underline-offset-4 hover:underline">Compare plans in detail</Link></p>
      </Section>

      <Faq />
      <Cta />
    </>
  );
}
