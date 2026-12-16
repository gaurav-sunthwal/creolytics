import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Crown, Languages, MapPin, Megaphone, Sprout, TrendingUp, Users, UsersRound, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { CreatorBrowser } from "@/components/marketing/creator-browser";
import { Faq } from "@/components/marketing/faq";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { ScrollStage } from "@/components/marketing/scroll-stage";
import { StepsScroll, type Step } from "@/components/marketing/steps-scroll";
import { PlatformHub } from "@/components/marketing/platform-hub";
import { toolLinks } from "@/components/marketing/links";
import { PixelEdge } from "@/components/marketing/pixel-edge";
import { Photo } from "@/components/marketing/photo";
import type { PhotoName } from "@/components/marketing/photos";
import { samples } from "@/components/marketing/samples";
import { ApproveVisual, DiscoverVisual, ShortlistVisual, VerifyVisual } from "@/components/marketing/visuals";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS, plans, rupees } from "@/config/site";
import { CITIES } from "@/data/mock/options";
import { full, maskName, num } from "@/lib/format";
import { BANDS } from "@/lib/rates";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const workflow: Step[] = [
  { title: "Find creators by city, language and budget", text: "Type what you need the way you'd brief a colleague. Every filter is on every plan, including tier 2 cities and regional languages.", link: ["Start searching", "/signup"], visual: <DiscoverVisual /> },
  { title: "Check the record before you pay", text: "An analyst asks each creator for rates and contacts in DMs. If anything is unclear, an admin checks the record before brands can see it.", link: ["How we check creators", "/about"], visual: <VerifyVisual /> },
  { title: "Plan the campaign in a shortlist", text: "One list per campaign, with notes for your team. The total cost updates as you add or drop creators.", link: ["See it in a demo", "/book-demo"], visual: <ShortlistVisual /> },
  { title: "Get the list approved, then call", text: "Request the full list once your team agrees. Every contact opens at once, watermarked with your company name.", link: ["How we keep contacts safe", "/#security"], visual: <ApproveVisual /> },
];

const inBand = (i: number) => samples.filter((c) => c.followers >= BANDS[i][1] && c.followers < BANDS[i][2]).length;
const kinds: { icon: LucideIcon; title: string; text: string; count: number }[] = [
  { icon: Sprout, title: "Nano creators", text: `${BANDS[0][0]} followers. Close-knit audiences that reply.`, count: inBand(0) },
  { icon: Users, title: "Micro creators", text: `${BANDS[1][0]} followers. The usual first campaign.`, count: inBand(1) },
  { icon: UsersRound, title: "Mid-tier creators", text: `${BANDS[2][0]} followers. Reach with room to negotiate.`, count: inBand(2) },
  { icon: Megaphone, title: "Macro creators", text: `${BANDS[3][0]} followers. For launches and big moments.`, count: inBand(3) },
  { icon: Crown, title: "Top creators", text: `${BANDS[4][0]} followers. Names your audience already knows.`, count: inBand(4) },
  { icon: TrendingUp, title: "Rising creators", text: "Growing fast this month, before the rate goes up.", count: samples.filter((c) => c.isRising).length },
  { icon: MapPin, title: "Tier 2 cities", text: "Indore, Kochi, Surat and more, where metros don't reach.", count: samples.filter((c) => c.tier === "Tier 2").length },
  { icon: Languages, title: "Regional languages", text: "Marathi, Tamil, Malayalam, Punjabi and others.", count: samples.filter((c) => c.languages.some((l) => l !== "Hindi" && l !== "English")).length },
];

const audiences: { photo: PhotoName; title: string; text: string; link: [string, string] }[] = [
  { photo: "palette", title: "D2C and online brands", text: "Find creators who sell in your category and city, and know the cost of a campaign before you start it.", link: ["Start free", "/signup"] },
  { photo: "chai", title: "Agencies", text: "A workspace for each client, lists your team can share, and numbers you can show the brand.", link: ["See agency features", "/agencies"] },
  { photo: "laddu", title: "Your first campaign", text: "No agency, no big budget. Pick a city and a price, and message creators the same day.", link: ["Book a demo", "/book-demo"] },
];

const security = [
  ["Every list is approved", "Our team checks each list request before its contacts open."],
  ["No bulk download", "Lists open inside the app, on every plan."],
  ["Your name on every list", "Company name and ID run across each list of contacts."],
  ["Everyone sees only their part", "Analysts see their own entries. Clients see what they unlock."],
  ["Every action is written down", "Unlocks, requests and approvals are kept with a name, time and IP."],
  ["Odd behaviour gets flagged", "Too many unlocks within an hour puts an account under review."],
];

const pricingPoints = [`Start with ${FREE_UNLOCKS} free unlocks, no card needed`, "One credit unlocks one creator's phone and email", "Every filter on every plan", "Pay yearly and get two months free"];

const ribbon = [...samples].sort((a, b) => b.followers - a.followers).slice(0, 14);

const HEADLINE = "Find the right creators. Verified by people, not bots.";

const h2 = "poster text-[clamp(2.75rem,1.75rem+4.4vw,5.5rem)]";

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        {/* Faint grid that fades out, plus a soft sage glow behind the headline. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] mask-[radial-gradient(70%_60%_at_50%_0%,#000_30%,transparent_100%)]" />
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[820px] bg-[radial-gradient(50%_50%_at_50%_0%,var(--secondary),transparent_80%),radial-gradient(30%_40%_at_85%_30%,color-mix(in_srgb,var(--sage)_18%,transparent),transparent_70%),radial-gradient(30%_40%_at_12%_45%,color-mix(in_srgb,var(--linen)_90%,transparent),transparent_70%)]" />
        <div className="wrap pt-14 text-center lg:pt-24">
          <div className="rise">
            <Link href="/#features" className="focus-ring mx-auto inline-flex items-center gap-2 rounded-full border bg-card/80 px-3.5 py-1.5 text-small font-medium text-body shadow-float backdrop-blur transition-colors hover:border-border-strong">
              <span className="size-2 rounded-full bg-primary" />
              Human-verified creator data for India <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <h1 aria-label={HEADLINE} className="mx-auto mt-7 max-w-5xl text-[clamp(2.75rem,1.5rem+5.4vw,5.75rem)] leading-[0.98]">
            {HEADLINE.split(" ").map((w, i) => (
              <span key={i} aria-hidden className="mr-[0.22em] inline-block overflow-hidden pb-[0.08em] align-top last:mr-0">
                <span className={cn("inline-block animate-[word-up_0.9s_var(--ease-out)_both]", i >= 4 && i <= 6 && "text-primary")} style={{ animationDelay: `${i * 60}ms` }}>{w}</span>
              </span>
            ))}
          </h1>
          <p className="rise mx-auto mt-7 max-w-xl text-lead text-pretty text-body [--d:450ms]">Search {samples.length} Instagram creators across {CITIES.length} Indian cities by niche, language and budget, with rates and contacts our team has checked by hand.</p>
          <div className="rise mt-9 flex flex-wrap justify-center gap-3 [--d:530ms]">
            <Button asChild size="lg"><Link href="/signup">Get started free</Link></Button>
            <Button asChild size="lg" variant="outline" className="bg-card/70 backdrop-blur"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
          <p className="rise mt-4 text-small text-muted-foreground [--d:600ms]">No card required. {FREE_UNLOCKS} free unlocks.</p>
        </div>

        <div className="relative mx-auto mt-14 w-full max-w-[1280px] px-4 pb-16 sm:px-8 lg:mt-20 lg:pb-24">
          <ScrollStage>
            <div className="rise rounded-[32px] border border-white/60 bg-linear-to-b from-secondary to-card/40 p-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.7)] ring-1 ring-primary/5 [--d:700ms] sm:p-5 lg:p-8"><HeroPreview /></div>
          </ScrollStage>
          <p className="mt-6 text-center text-small text-muted-foreground">A working slice of the app. Click into the search and try a city, a niche or a budget.</p>
        </div>
      </section>

      <section aria-label="Cities" className="border-y bg-subtle py-10">
        <p className="wrap text-center text-small text-muted-foreground">Creators in this demo come from {CITIES.length} cities, metros and tier 2</p>
        <div className="mt-6 overflow-hidden mask-x-from-85%">
          <ul className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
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
          <h2 className={cn(h2, "mx-auto max-w-4xl")}>Real creators, one search away</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lead text-body">From nano creators with close-knit audiences to names everyone knows. Names stay hidden until you unlock them, but the price and the numbers don&apos;t.</p>
        </div>
        <CreatorBrowser />
      </section>

      <section aria-labelledby="platforms" className="border-t py-20 lg:py-28">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <PlatformHub />
          <div>
            <h2 id="platforms" className={h2}>Your creators post everywhere</h2>
            <p className="mt-6 max-w-xl text-lead text-body">Brands brief creators for reels, shorts and posts on Instagram, YouTube, Facebook, X and LinkedIn. Each record starts from the creator&apos;s Instagram, and the free look-up also reads public YouTube and X profiles.</p>
            <Button asChild size="lg" className="mt-9"><Link href="/free-tools">Try the free look-up</Link></Button>
          </div>
        </div>
      </section>

      <section id="features" className="py-20 lg:py-32">
        <div className="wrap">
          <div className="max-w-3xl">
            <h2 className={h2}>From a brief to a phone number, under one roof</h2>
            <p className="mt-6 max-w-xl text-lead text-body">Four steps, no spreadsheets and no chain of DMs. Scroll through them the way your team would.</p>
          </div>
          <div className="mt-16 lg:mt-8"><StepsScroll steps={workflow} /></div>
        </div>
      </section>

      <section className="bg-subtle py-20 lg:py-28">
        <div className="wrap">
          <div className="max-w-3xl">
            <h2 className={h2}>One database, three ways to use it</h2>
            <p className="mt-6 max-w-xl text-lead text-body">A brand selling online, an agency with many clients, or a shop trying creators for the first time.</p>
          </div>
          <ul className="mt-14 grid gap-6 md:grid-cols-3">
            {audiences.map((a) => (
              <li key={a.title}>
                <Link href={a.link[1]} className="focus-ring group flex h-full flex-col rounded-[24px] bg-card p-3 pb-6 transition-colors hover:bg-background">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[16px]"><Photo name={a.photo} sizes="(min-width: 768px) 400px, 100vw" decorative className="transition-transform duration-700 ease-(--ease-out) group-hover:scale-[1.04]" /></div>
                  <h3 className="mt-6 px-3 text-2xl">{a.title}</h3>
                  <p className="mt-2 px-3 text-body">{a.text}</p>
                  <span className="mt-auto px-3 pt-5 font-medium text-primary group-hover:underline group-hover:underline-offset-4">{a.link[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-subtle">
        <div className="wrap grid gap-12 py-20 lg:grid-cols-[1fr_2.2fr] lg:gap-16 lg:py-28">
          <div>
            <h2 className="poster text-[clamp(2.5rem,1.75rem+3vw,4rem)]">Every kind of creator, already sorted</h2>
            <p className="mt-5 text-body">Each card shows how many are in this demo.</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {kinds.map(({ icon: Icon, title, text, count }) => (
              <li key={title} className="flex flex-col rounded-2xl border bg-card p-4 sm:p-5">
                <Icon className="size-5 text-primary" strokeWidth={1.5} />
                <h3 className="mt-5 text-lg">{title}</h3>
                <p className="mt-1.5 text-small text-body">{text}</p>
                <p className="mt-auto pt-5 text-small text-muted-foreground"><span className="font-medium text-foreground tabular-nums">{count}</span> in this demo</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="security" className="relative bg-deep text-white">
        {/* The same watermark clients see on their lists. */}
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: watermark("Your company CL-0000", "#ffffff", 0.035) }} />
        <div className="wrap relative grid gap-12 py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-28">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className={h2}>Creators trust us with their phone numbers</h2>
            <p className="mt-6 max-w-sm text-white/65">So the database is built to stay where it is. The faint text behind this section is the watermark every client list carries.</p>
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
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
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
          <div className="rounded-[24px] bg-raised p-3 sm:p-4">
            <table className="w-full overflow-hidden rounded-2xl bg-card">
              <caption className="sr-only">Plans</caption>
              <thead><tr className="border-b text-left text-small text-muted-foreground *:px-5 *:py-3.5 *:font-normal"><th>Plan</th><th className="text-right">Credits a month</th><th className="text-right max-sm:hidden">Seats</th><th className="text-right">Price</th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.name} className="border-b last:border-0 *:px-5 *:py-5">
                    <td><p className="font-medium">{p.name}</p><p className="mt-0.5 max-w-[16rem] text-small text-muted-foreground">{p.blurb}</p></td>
                    <td className="text-right tabular-nums">{full(p.credits)}</td>
                    <td className="text-right tabular-nums max-sm:hidden">{p.seats}</td>
                    <td className="text-right whitespace-nowrap">{p.name === "Agency" && p.price === null ? "Custom" : rupees(p.price)}</td>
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
          <h2 className="poster mx-auto max-w-5xl text-[clamp(3rem,1.5rem+6vw,7.5rem)]">Your next ten creators are already in here</h2>
          <p className="mx-auto mt-6 max-w-lg text-lead text-white/70">Find them, check them and call them, at a price that fits an Indian marketing budget.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-linen text-deep hover:bg-white"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/5"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
        <div aria-hidden className="mt-16 mask-x-from-80%">
          <ul className="flex w-max animate-marquee gap-3">
            {[...ribbon, ...ribbon].map((c, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] py-3 pr-5 pl-3 text-left">
                <Avatar name={c.name} />
                <span><span className="block text-[15px] font-medium">{maskName(c.name)}</span><span className="block text-small text-white/60">{c.category}, {c.city}</span></span>
                <span className="ml-3 text-small text-white/80 tabular-nums">{num(c.followers)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
